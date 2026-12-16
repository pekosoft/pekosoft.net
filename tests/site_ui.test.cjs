const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'site_ui.js'), 'utf8');

function fixture({ url = '/', refs = ['/', '/first', '/?brand=one'], saved = {}, native = false,
  background = '/photo.png', rootInversion = false } = {}) {
  const nodes = [];
  function element(tag = 'div') {
    const node = {
      tagName: tag.toUpperCase(), nodeType: tag === '#text' ? 3 : 1,
      children: [], attributes: {}, dataset: {}, style: {}, events: {},
      get textContent() { return this.nodeType === 3 ? this.data : this.children.map(child => child.textContent).join(''); },
      set textContent(value) {
        const text = element('#text');
        text.data = value;
        this.replaceChildren(text);
      },
      splitText(offset) {
        const text = element('#text');
        text.data = this.data.slice(offset);
        this.data = this.data.slice(0, offset);
        return text;
      },
      get parentElement() { return this.parent; },
      get firstChild() { return this.children[0] || null; },
      get className() { return this.attributes.class || ''; },
      set className(value) { this.attributes.class = value; },
      classList: {
        add(...names) {
          node.className = [...new Set([...node.className.split(' ').filter(Boolean), ...names])].join(' ');
        },
        remove(...names) {
          node.className = node.className.split(' ').filter(name => name && !names.includes(name)).join(' ');
        },
        contains(name) { return node.className.split(' ').includes(name); },
        toggle(name, on) {
          const names = new Set(node.className.split(' ').filter(Boolean));
          if (on ?? !names.has(name)) names.add(name);
          else names.delete(name);
          node.className = [...names].join(' ');
        }
      },
      setAttribute(name, value) { this.attributes[name] = String(value); },
      getAttribute(name) { return this.attributes[name] ?? null; },
      removeAttribute(name) {
        delete this.attributes[name];
        if (name === 'id') delete this.id;
      },
      addEventListener(name, callback) { (this.events[name] ||= []).push(callback); },
      fire(name, event = {}) { for (const callback of this.events[name] || []) callback(event); },
      click() { this.fire('click'); },
      append(...children) {
        for (const child of children) { child.remove(); child.parent = this; this.children.push(child); }
      },
      prepend(child) { this.append(child); this.children.unshift(this.children.pop()); },
      insertBefore(child, reference) {
        child.remove();
        child.parent = this;
        const index = reference ? this.children.indexOf(reference) : this.children.length;
        this.children.splice(index, 0, child);
      },
      replaceChildren(...children) {
        for (const child of [...this.children]) child.remove();
        this.append(...children);
      },
      remove() {
        if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);
        this.parent = null;
      },
      after(child) { this.parent.append(child); },
      replaceWith(child) {
        this.parent.insertBefore(child, this);
        this.remove();
      },
      closest(selector) {
        if (selector === 'li' && this.tagName === 'LI' ||
            selector === '.toc-controls' && this.classList.contains('toc-controls') ||
            selector === 'svg' && this.tagName === 'SVG' ||
            selector === '[data-overview-table]' && this.dataset.overviewTable !== undefined) return this;
        return this.parent?.closest(selector) || null;
      },
      matches(selector) { return selector === 'a[href]' && this.tagName === 'A'; },
      querySelectorAll(selector) {
        const descendants = this.children.flatMap(child => [child, ...child.querySelectorAll('*')]);
        if (selector === '*') return descendants.filter(child => child.nodeType === 1);
        if (selector === 'a[href]') return descendants.filter(child => child.tagName === 'A');
        return [];
      },
      querySelector(selector) {
        const descendants = this.querySelectorAll('*');
        if (selector === 'img:not([alt=""])') {
          return descendants.find(child => child.tagName === 'IMG' && child.getAttribute('alt') !== '');
        }
        if (selector === '.toc-controls') return descendants.find(child => child.classList.contains('toc-controls'));
        if (selector === '.toc-content') return descendants.find(child => child.classList.contains('toc-content'));
        if (selector === 'ul') return descendants.find(child => child.tagName === 'UL');
        if (selector === 'a[href="/"]' || selector === 'li a[href="/"]') {
          return descendants.find(child => child.tagName === 'A' && new URL(child.href).pathname === '/' &&
            !new URL(child.href).search && (selector[0] !== 'l' || child.closest('li')));
        }
        if (selector === 'li a[aria-current="page"]') {
          return descendants.find(child => child.tagName === 'A' && child.getAttribute('aria-current') === 'page' && child.closest('li'));
        }
        return descendants.find(child => selector.includes('img') && child.tagName === 'IMG' ||
          selector.includes('.external-link-icon') && child.classList.contains('external-link-icon') ||
          selector.includes('use[href$="#external"]') && child.getAttribute('href')?.endsWith('#external'));
      }
    };
    nodes.push(node);
    return node;
  }
  const values = new Map(Object.entries(saved));
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const location = new URL(url, 'http://localhost:8000');
  const destinations = [];
  location.assign = ref => destinations.push(new URL(ref, location.href).href);
  const document = element();
  document.currentScript = { dataset: { background, iconVersion: '123', rootInversion: String(rootInversion) } };
  document.documentElement = element('html');
  document.body = element('body');
  document.append(document.body);
  document.getElementById = id => nodes.find(node => node.id === id);
  document.createElement = element;
  document.createElementNS = (namespace, tag) => element(tag);
  document.createTreeWalker = root => {
    const textNodes = [];
    const collect = node => {
      for (const child of node.children) {
        if (child.nodeType === 3) textNodes.push(child);
        else collect(child);
      }
    };
    collect(root);
    let index = 0;
    return { nextNode: () => textNodes[index++] || null };
  };
  const toc = element('nav');
  toc.id = 'toc';
  document.body.append(toc);
  const list = element('ul');
  toc.append(list);
  for (const ref of refs) {
    const item = element('li');
    const link = element('a');
    link.href = new URL(ref, location.href).href;
    link.origin = location.origin;
    item.append(link);
    list.append(item);
  }
  const controls = element();
  document.body.append(controls);
  document.querySelector = selector => selector === '#settings-panel .settings-panel-scroll' ? controls : null;
  if (native) {
    const play = element('button');
    play.id = 'play-site-button';
    controls.append(play);
    play.addEventListener('click', () => {
      localStorage.setItem('global.site_play_active', String(localStorage.getItem('global.site_play_active') !== 'true'));
      play.classList.toggle('button-on', localStorage.getItem('global.site_play_active') === 'true');
    });
  }
  const timers = new Map();
  let nextTimer = 0;
  const window = element();
  window.location = location;
  window.history = {
    state: null,
    replaceState(state, title, url) { location.href = new URL(url, location.href).href; }
  };
  const context = {
    document, window, localStorage, URL, console, NodeFilter: { SHOW_TEXT: 4 },
    MutationObserver: class { observe() {} },
    setTimeout(callback) { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  vm.runInNewContext(source.replace("  document.addEventListener('DOMContentLoaded', () => {",
    "  globalThis.features = { setupBackground, setupNavigation, setupOverviewViews, markExternalLinks };\n  document.addEventListener('DOMContentLoaded', () => {"), context);
  return { ...context, features: context.features, controls, toc, list, values, timers, destinations, element };
}

test('Background defaults off, persists a toggle and restores off when storage is reset', () => {
  const page = fixture({ rootInversion: true });
  page.features.setupBackground();
  const button = page.document.getElementById('toggle-background-button');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(page.document.body.children[0].style.backgroundImage, 'none');
  assert.equal(page.document.body.children[0].classList.contains('bitmap'), true);
  assert.equal(page.document.body.children[0].classList.contains('background-photo'), true);
  button.click();
  assert.equal(page.values.get('global.background_enabled'), 'true');
  assert.equal(page.document.body.children[0].style.backgroundImage, 'url("/photo.png")');
  const restored = fixture({ saved: Object.fromEntries(page.values) });
  restored.features.setupBackground();
  assert.equal(restored.document.body.children[0].classList.contains('background-photo'), true);
  assert.equal(restored.document.body.children[0].classList.contains('bitmap'), false);
  assert.equal(restored.document.getElementById('toggle-background-button').getAttribute('aria-pressed'), 'true');
  restored.values.clear();
  restored.window.fire('storage', { key: null });
  assert.equal(restored.document.getElementById('toggle-background-button').getAttribute('aria-pressed'), 'false');
});

test('Background sits immediately before Reset in flat, wrapped and inline Settings', () => {
  for (const layout of ['flat', 'wrapped', 'inline']) {
    const page = fixture();
    const mode = page.element('button');
    mode.id = 'toggle-mode-button';
    const share = page.element('button');
    const reset = page.element('button');
    reset.id = 'reset-settings-button';
    page.controls.append(mode, share);
    if (layout === 'wrapped') {
      const row = page.element();
      row.append(reset);
      page.controls.append(row);
    } else {
      page.controls.append(reset);
    }
    if (layout === 'inline') page.document.querySelector = () => null;
    page.features.setupBackground();
    const button = page.document.getElementById('toggle-background-button');
    assert.equal(button.children[0].children[0].getAttribute('href'), '/icons.svg?v=123#image', layout);
    const siblings = reset.parentElement.children;
    assert.equal(siblings[siblings.indexOf(reset) - 1], button, layout);
    assert.deepEqual(page.controls.children.slice(0, 2), [mode, share], layout);
    assert.equal(button.children.some(child => child.tagName === 'SPAN'), layout !== 'inline', layout);
  }
});

test('Gradient background follows the accent variables and toggle without bitmap inversion', () => {
  const page = fixture({
    background: 'gradient', rootInversion: true,
    saved: { 'global.background_enabled': 'true' }
  });
  page.features.setupBackground();
  const background = page.document.body.children[0];
  const button = page.document.getElementById('toggle-background-button');
  assert.equal(background.style.backgroundImage, 'linear-gradient(135deg, var(--color2), var(--color1))');
  assert.equal(background.classList.contains('bitmap'), false);
  assert.equal(background.classList.contains('background-photo'), false);
  button.click();
  assert.equal(background.style.backgroundImage, 'none');
  assert.equal(page.document.documentElement.classList.contains('site-background-enabled'), false);
  button.click();
  assert.equal(background.style.backgroundImage, 'linear-gradient(135deg, var(--color2), var(--color1))');
});

test('Navigation preserves brand queries, wraps and places Home only in the toolbar', () => {
  const page = fixture({ url: '/?brand=one' });
  page.features.setupNavigation();
  page.document.getElementById('next-site-button').click();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/');
  page.document.getElementById('prev-site-button').click();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/first');
  assert.equal(page.toc.querySelectorAll('a[href]').filter(link => new URL(link.href).pathname === '/' && !new URL(link.href).search).length, 1);
  const toolbarItem = page.list.children[0];
  assert.equal(toolbarItem.getAttribute('role'), 'presentation');
  assert.equal(toolbarItem.children[0].className, 'toc-controls');
  assert.equal(toolbarItem.children[0].children.length, 4);
  assert.deepEqual(toolbarItem.children[0].children.map(control => control.className),
    Array(4).fill('settings-toggle'));
});

test('Playback has one timer, advances with its query and Escape cancels it', () => {
  const page = fixture({ url: '/first' });
  page.features.setupNavigation();
  const play = page.document.getElementById('play-site-button');
  play.click();
  page.window.fire('pageshow');
  assert.equal(page.timers.size, 1);
  [...page.timers.values()][0]();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/?brand=one');
  page.document.fire('keydown', { key: 'Escape' });
  assert.equal(page.timers.size, 0);
  assert.equal(play.getAttribute('aria-pressed'), 'false');
});

test('Skip and Play omit opted-out links while retaining their manual destinations', () => {
  const page = fixture({ url: '/updates', refs: ['/', '/bands', '/updates', '/tree'] });
  const tree = page.toc.querySelectorAll('a[href]').find(link => new URL(link.href).pathname === '/tree');
  tree.dataset.playSkip = 'true';
  page.features.setupNavigation();
  page.document.getElementById('next-site-button').click();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/');
  page.document.getElementById('prev-site-button').click();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/bands');
  page.document.getElementById('play-site-button').click();
  [...page.timers.values()][0]();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/');
  assert.ok(page.toc.querySelectorAll('a[href]').includes(tree));
});

test('Existing Play is moved, not rebound, and previous navigation stops its controller', () => {
  const page = fixture({ native: true, url: '/first' });
  page.features.setupNavigation();
  const play = page.document.getElementById('play-site-button');
  assert.equal(play.events.click.length, 1);
  play.click();
  page.document.getElementById('prev-site-button').click();
  assert.equal(page.values.get('global.site_play_active'), 'false');
  assert.equal(page.timers.size, 0);
  assert.equal(page.destinations.pop(), 'http://localhost:8000/');
});

test('An existing toolbar moves into the list without replacing its controls', () => {
  const page = fixture();
  const toolbar = page.element();
  toolbar.className = 'toc-controls';
  const home = page.element('a');
  home.href = 'http://localhost:8000/';
  home.origin = 'http://localhost:8000';
  const playback = page.element();
  const buttons = ['prev-site-button', 'play-site-button', 'next-site-button'].map(id => {
    const button = page.element('button');
    button.id = id;
    return button;
  });
  let clicks = 0;
  buttons[1].addEventListener('click', () => { clicks++; });
  playback.append(...buttons);
  toolbar.append(home, playback);
  page.toc.prepend(toolbar);

  page.features.setupNavigation();
  assert.equal(page.list.children[0].children[0], toolbar);
  assert.deepEqual(toolbar.children, [home, ...buttons]);
  buttons[1].click();
  assert.equal(clicks, 1);
});

test('A button-based front-page link moves to Home with its original Beta destination and handler', () => {
  const page = fixture({ refs: ['/audio_player', '/tuner'], url: '/beta' });
  const content = page.element();
  content.className = 'toc-content';
  const column = page.element();
  const menu = page.element('button');
  menu.id = 'toggle-menu-button';
  menu.className = 'square';
  page.document.body.append(menu);
  const home = page.element('button');
  home.className = 'toc-button';
  home.dataset.href = '/beta';
  home.dataset.frontPageIcon = 'beta';
  home.title = 'Beta';
  home.setAttribute('aria-label', 'Beta');
  home.setAttribute('aria-current', 'page');
  home.addEventListener('click', () => page.window.location.assign(home.dataset.href));
  column.append(home);
  content.append(column);
  page.toc.prepend(content);
  const query = page.toc.querySelector.bind(page.toc);
  page.toc.querySelector = selector =>
    selector === '.toc-content .toc-column:first-child > .toc-button[data-href]' ? home : query(selector);
  page.features.setupNavigation();
  assert.equal(content.children[0].children[0], home);
  assert.equal(home.className, 'square');
  assert.equal(home.children[0].children[0].getAttribute('href'), '/icons.svg?v=123#beta');
  assert.equal(home.getAttribute('aria-label'), 'Beta');
  assert.equal(home.title, 'Beta');
  assert.equal(home.events.click.length, 1);
  home.click();
  assert.equal(page.destinations.pop(), 'http://localhost:8000/beta');
  assert.equal(content.children.includes(column), false);
});

test('External text links get one decorative marker, unlike internal and image links', () => {
  const page = fixture();
  page.document.querySelector = selector => selector === 'link[rel="canonical"]'
    ? { href: 'https://site.example/first' } : null;
  const links = ['/first', 'https://other.example/text', 'https://other.example/image', 'https://site.example/about'].map(href => {
    const link = page.element('a');
    link.href = new URL(href, page.window.location.href).href;
    link.textContent = 'Destination \n';
    page.document.body.append(link);
    return link;
  });
  links[2].append(page.element('img'));
  page.features.markExternalLinks(page.document);
  page.features.markExternalLinks(page.document);
  assert.equal(links[0].children.length, 1);
  assert.equal(links[1].children.length, 1);
  assert.equal(links[1].children[0].children[1].children[0].data, 'Destination ');
  assert.equal(links[1].children[0].children[1].children[1].getAttribute('aria-hidden'), 'true');
  assert.equal(links[2].children.length, 2);
  assert.equal(links[3].children.length, 1);
});

test('External markers stay with the final label text rather than becoming a separate flex item', () => {
  const page = fixture();
  const link = page.element('a');
  link.href = 'https://other.example/equipment';
  const icon = page.element('svg');
  const label = page.element('span');
  label.textContent = 'Equipment name \n';
  link.append(icon, label);
  page.document.body.append(link);
  page.features.markExternalLinks(page.document);
  page.features.markExternalLinks(page.document);
  assert.deepEqual(link.children, [icon, label]);
  assert.equal(label.children[0].children[0].data, 'Equipment ');
  assert.equal(label.children[0].children[1].children[0].data, 'name ');
  assert.equal(label.children[0].children[1].children[1].className, 'external-link-icon');
  assert.equal(label.children[0].children.length, 2);
});

test('Decorative images preserve external markers on text links', () => {
  const page = fixture();
  const link = page.element('a');
  link.href = 'https://other.example/artist';
  const logo = page.element('img');
  logo.setAttribute('alt', '');
  const label = page.element('span');
  label.textContent = 'Artist name';
  link.append(logo, label);
  page.document.body.append(link);

  const imageOnlyLink = page.element('a');
  imageOnlyLink.href = 'https://other.example/logo';
  const imageOnly = page.element('img');
  imageOnly.setAttribute('alt', '');
  imageOnlyLink.append(imageOnly);
  page.document.body.append(imageOnlyLink);

  page.features.markExternalLinks(page.document);
  page.features.markExternalLinks(page.document);
  assert.deepEqual(link.children, [logo, label]);
  assert.equal(label.children[0].children[1].children[0].data, 'name ');
  assert.equal(label.children[0].children[1].children[1].className, 'external-link-icon');
  assert.deepEqual(imageOnlyLink.children, [imageOnly]);
});

test('Existing external markers are reused beside trimmed text without duplication', () => {
  const page = fixture();
  const link = page.element('a');
  link.href = 'https://other.example/venue';
  link.textContent = 'Venue ';
  const icon = page.element('svg');
  icon.className = 'external-link-icon';
  link.append(icon);
  page.document.body.append(link);
  page.features.markExternalLinks(page.document);
  page.features.markExternalLinks(page.document);
  assert.equal(link.children.length, 1);
  assert.equal(link.children[0].children[1].children[0].data, 'Venue ');
  assert.equal(link.children[0].children[1].children[1], icon);
});

function overviewFixture(options) {
  const page = fixture(options);
  const overview = page.element('main');
  overview.dataset.overview = 'hardware';
  overview.dataset.overviewView = 'grid';
  const form = page.element('form');
  const button = page.element('button');
  const icon = page.element('use');
  button.querySelector = selector => selector === 'use' ? icon : null;
  const items = page.element('ul');
  const table = page.element('div');
  table.dataset.overviewTable = '';
  const entries = [page.element('li'), page.element('tr')];
  entries.forEach(entry => { entry.dataset.overviewEntry = 'entry'; });
  items.append(entries[0]);
  table.append(entries[1]);
  const controls = {
    '[data-overview-form]': form, '[data-overview-toggle]': button,
    '[data-overview-items]': items, '[data-overview-table]': table
  };
  overview.querySelector = selector => controls[selector] || null;
  overview.querySelectorAll = selector => selector === '[data-overview-entry]' ? entries : [];
  page.document.querySelectorAll = selector => selector === '[data-overview]' ? [overview] : [];
  return { ...page, overview, form, button, icon, items, table, entries };
}

test('Overview views restore per-page preferences and cycle without losing query or fragment state', () => {
  const page = overviewFixture({
    url: '/hardware?filter=one#entry',
    saved: { 'site.overview-view.v1:hardware': 'list', 'site.overview-view.v1:software': 'table' }
  });
  page.features.setupOverviewViews();
  assert.equal(page.overview.dataset.overviewView, 'list');
  assert.equal(page.items.hidden, false);
  assert.equal(page.table.hidden, true);
  assert.equal(page.button.value, 'table');
  assert.match(page.button.getAttribute('aria-label'), /^List view\. Switch to Table view\./);
  let prevented = false;
  page.form.fire('submit', { preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(page.overview.dataset.overviewView, 'table');
  assert.equal(page.items.hidden, true);
  assert.equal(page.table.hidden, false);
  assert.equal(page.icon.getAttribute('href'), '/icons.svg?v=123#view_table');
  assert.equal(page.values.get('site.overview-view.v1:hardware'), 'table');
  assert.equal(page.values.get('site.overview-view.v1:software'), 'table');
  assert.equal(page.window.location.searchParams.get('filter'), 'one');
  assert.equal(page.window.location.searchParams.get('view'), 'table');
  assert.equal(page.window.location.hash, '#entry');
  assert.equal(page.entries[0].id, undefined);
  assert.equal(page.entries[1].id, 'entry');
  page.form.fire('submit', { preventDefault() {} });
  assert.equal(page.overview.dataset.overviewView, 'grid');
  assert.equal(page.entries[0].id, 'entry');
  assert.equal(page.entries[1].id, undefined);
});

test('An explicit overview view overrides preferences, and Reset clears it from the URL', () => {
  const page = overviewFixture({ url: '/hardware?view=grid&filter=one',
    saved: { 'site.overview-view.v1:hardware': 'table' } });
  const reset = page.element('button');
  reset.id = 'reset-settings-button';
  page.features.setupOverviewViews();
  assert.equal(page.overview.dataset.overviewView, 'grid');
  reset.click();
  assert.equal(page.window.location.searchParams.has('view'), false);
  assert.equal(page.window.location.searchParams.get('filter'), 'one');
});
