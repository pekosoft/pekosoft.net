const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'index.js'), 'utf8');
const helpSource = source.slice(source.indexOf('function getStatusAssociatedLabel('), source.indexOf('const SITE_PLAY_STORAGE_KEY'));

test('Timeline Save targets the shared Save Bitmap Help entry', () => {
  let button;
  const footer = {
    querySelector() { return null; },
    appendChild(element) { button = element; }
  };
  const timeline = { querySelector: selector => selector === '.module-footer' ? footer : {} };
  const setupSource = source.slice(source.indexOf('function setupTimelineSaveButton('), source.indexOf('function getStatusAssociatedLabel('));
  vm.runInNewContext(`${setupSource}\nsetupTimelineSaveButton();`, {
    document: {
      getElementById() { return timeline; },
      createElement() { return { dataset: {}, addEventListener() {} }; }
    }
  });
  assert.equal(button.dataset.helpRelease, 'index');
  assert.equal(button.dataset.helpEntry, 'Save Bitmap');
});

function matches(element, selector) {
  return selector.split(',').some(part => {
    const excluded = [...part.matchAll(/:not\(([^)]+)\)/g)].map(match => match[1]);
    if (excluded.some(value => matches(element, value))) return false;
    const simple = part.trim().replace(/:not\([^)]+\)/g, '');
    const tag = simple.match(/^[\w-]+/)?.[0];
    if (tag && element.tagName.toLowerCase() !== tag) return false;
    const id = simple.match(/#([\w-]+)/)?.[1];
    if (id && element.id !== id) return false;
    const classes = [...simple.matchAll(/\.([\w-]+)/g)];
    if (classes.some(match => !element.classList.contains(match[1]))) return false;
    return [...simple.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, name, value]) =>
      element.hasAttribute(name) && (value === undefined || element.getAttribute(name) === value));
  });
}

function createElement(tag, attributes = {}, text = '', children = []) {
  const element = {
    tagName: tag.toUpperCase(), id: attributes.id || '', type: attributes.type || '',
    textContent: text, children, childNodes: [{ nodeType: 3, textContent: text }, ...children], parentElement: null,
    dataset: Object.fromEntries(Object.entries(attributes).filter(([key]) => key.startsWith('data-'))
      .map(([key, value]) => [key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), value])),
    classList: { contains: name => (attributes.class || '').split(/\s+/).includes(name) },
    getAttribute: name => attributes[name] ?? null,
    hasAttribute: name => Object.hasOwn(attributes, name),
    setAttribute(name, value) { attributes[name] = value; },
    addEventListener() {},
    closest(selector) {
      for (let node = this; node; node = node.parentElement) {
        if (matches(node, selector)) return node;
      }
      return null;
    },
    querySelector(selector) {
      for (const child of children) {
        if (matches(child, selector)) return child;
        const nested = child.querySelector(selector);
        if (nested) return nested;
      }
      return null;
    }
  };
  children.forEach(child => { child.parentElement = element; });
  return element;
}

function createHelp(url) {
  const location = new URL(url, 'http://localhost:8000');
  const assigned = [];
  location.assign = href => assigned.push(href);
  const listeners = new Map();
  const headings = [];
  const text = createElement('span');
  const icon = createElement('use');
  const helpIcon = createElement('svg');
  const link = createElement('a', { title: 'Open Help', 'data-status-help': '' }, '', [helpIcon]);
  const back = createElement('button', { title: 'Back', 'data-status-back': '' });
  const bar = {
    getAttribute: () => 'Ready',
    querySelector: selector => ({
      '[data-status-text]': text, '[data-status-help]': link,
      '[data-status-icon]': icon, '[data-status-back]': back
    })[selector]
  };
  const document = {
    querySelectorAll: selector => ({
      '[data-statusbar]': [bar], label: [], '.feature-row h1': headings
    })[selector] || [],
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    }
  };
  const window = { location, history: { length: 2 }, setTimeout: () => 1 };
  const api = vm.runInNewContext(`${helpSource}
    ({ getStatusDescriptor, getStatusHelpHref, setupStatusBars, scrollToRequestedHelpEntry });
  `, { document, window, URLSearchParams, clearTimeout() {} });
  api.setupStatusBars();
  return {
    ...api, link, helpIcon, location, assigned, text,
    dispatch(type, target, properties = {}) {
      const event = {
        target, preventDefault() { this.prevented = true; },
        stopImmediatePropagation() { this.stopped = true; }, ...properties
      };
      listeners.get(type)?.forEach(handler => handler(event));
      return event;
    },
    addHeading(name, kind, entry) {
      const object = createElement('span', { class: 'object' }, kind);
      const heading = createElement('h1', entry ? { 'data-help-entry': entry } : {}, `${name} ${kind}`, [object]);
      heading.childNodes = [{ textContent: `${name} ` }, object];
      const row = createElement('div', { class: 'feature-row' }, '', [heading]);
      row.scrollIntoView = () => { row.scrolled = true; };
      headings.push(heading);
      return row;
    }
  };
}

test('Dev controls open General Help without a removed entry', () => {
  const help = createHelp('/dev');
  const control = createElement('button', {
    title: 'Background grid', 'data-help-release': 'index', 'data-help-entry': 'Grid'
  }, 'Grid');
  createElement('main', { 'data-help-page': '' }, '', [control]);
  help.dispatch('mouseover', control);
  assert.equal(help.link.href, '/help?t=index');
  assert.equal(help.dispatch('click', control, { ctrlKey: true }).prevented, true);
  assert.deepEqual(help.assigned, ['/help?t=index']);
});

test('TOC page buttons open their General Help entries from tools and documentation', () => {
  for (const page of ['/bpm_calculator', '/about?t=bpm_calculator', '/help?t=index', '/history?t=piano']) {
    const help = createHelp(page);
    for (const name of ['Tool', 'Help', 'History', 'About']) {
      const button = createElement('button', {
        title: name, 'data-help-release': 'index', 'data-help-kind': 'page'
      }, name);
      const destination = `/help?t=index&e=${name.toLowerCase()}&k=page`;
      help.dispatch('mouseover', button);
      assert.equal(help.link.href, destination);
      assert.equal(help.dispatch('click', button).prevented, undefined);
      assert.equal(help.dispatch('click', button, { ctrlKey: true }).prevented, true);
      assert.equal(help.dispatch('keydown', button, { key: 'Enter', ctrlKey: true }).prevented, true);
      assert.deepEqual(help.assigned.slice(-2), [destination, destination]);
    }
  }

  const help = createHelp('/help?t=index&e=history&k=page');
  const module = help.addHeading('History', 'module');
  const page = help.addHeading('History', 'pages');
  help.scrollToRequestedHelpEntry();
  assert.equal(page.scrolled, true);
  assert.equal(module.scrolled, undefined);
});

test('TOC tools link to the top of the destination Help for mouse and keyboard shortcuts', () => {
  for (const [page, slug, name] of [['/', 'tap_pad', 'Tap Pad'], ['/piano', 'drum_machine', 'Drum Machine']]) {
    const help = createHelp(page);
    const tool = createElement('button', { 'data-href': `/${slug}`, title: name }, name);
    const icon = createElement('svg');
    tool.children.push(icon);
    icon.parentElement = tool;
    createElement('div', { 'data-toc-tools': '' }, '', [tool]);
    const destination = `/help?t=${slug}`;
    help.dispatch('mouseover', icon);
    assert.equal(help.link.href, destination);
    assert.equal(help.link.getAttribute('aria-label'), `Open Help for ${name}`);
    assert.equal(help.dispatch('click', icon).prevented, undefined);
    assert.equal(help.dispatch('click', icon, { ctrlKey: true }).prevented, true);
    assert.equal(help.dispatch('keydown', tool, { key: 'Enter', ctrlKey: true }).prevented, true);
    assert.deepEqual(help.assigned, [destination, destination]);
  }
});

test('status Help retains the control destination through hover, focus and clicking its icon', () => {
  for (const [page, release] of [['/tap_pad', 'tap_pad'], ['/drum_machine', 'drum_machine'], ['/help?t=metronome', 'metronome']]) {
    const help = createHelp(page);
    const control = createElement('button', { title: 'Reset to default' }, 'Reset',
      [createElement('span', { class: 'button-text' }, 'Reset')]);
    help.dispatch('mouseover', control);
    const destination = `/help?t=${release}&e=reset&k=button`;
    assert.equal(help.link.href, destination);
    help.dispatch('mouseout', control, { relatedTarget: help.helpIcon });
    help.dispatch('mouseover', help.helpIcon);
    help.dispatch('focusout', control, { relatedTarget: help.link });
    help.dispatch('focusin', help.link);
    const shortcutClick = help.dispatch('click', help.helpIcon, { ctrlKey: true });
    const shortcutKey = help.dispatch('keydown', help.link, { key: 'Enter', ctrlKey: true });
    assert.ok(!shortcutClick.prevented && !shortcutKey.prevented);
    assert.deepEqual(help.assigned, []);
    const click = help.dispatch('click', help.helpIcon);
    assert.equal(help.link.hidden, false);
    assert.equal(help.link.href, destination);
    assert.equal(help.link.getAttribute('aria-label'), 'Open Help for Reset');
    assert.ok(!click.prevented);
    const url = new URL(help.link.href, help.location);
    help.location.pathname = url.pathname;
    help.location.search = url.search;
    const row = help.addHeading('Reset', 'button');
    help.scrollToRequestedHelpEntry();
    assert.equal(row.scrolled, true);
  }
});

test('identical Play headings and shared Rulers names keep their distinct Help destinations', () => {
  const play = createHelp('/audio_player');
  const playButton = createElement('button', { title: 'Start cycling meters',
    'data-help-entry': 'Meters play', 'data-help-release': 'index' }, 'Play');
  assert.equal(play.getStatusHelpHref(play.getStatusDescriptor(playButton)), '/help?t=index&e=meters+play&k=button');
  for (const [entry, kind, expected] of [
    ['meters+play', 'button', 'meterPlay'], ['play', 'button', 'menuPlay'],
    ['rulers', 'button', 'meterRulers'], ['rulers', 'option', 'settingsRulers']
  ]) {
    const help = createHelp(`/help?t=index&e=${entry}&k=${kind}`);
    const rows = {
      meterPlay: help.addHeading('Play', 'button', 'Meters play'),
      menuPlay: help.addHeading('Play', 'button'),
      meterRulers: help.addHeading('Rulers', 'button'),
      settingsRulers: help.addHeading('Rulers', 'option')
    };
    help.scrollToRequestedHelpEntry();
    assert.deepEqual(Object.keys(rows).filter(key => rows[key].scrolled), [expected]);
  }
});

test('Instrument Bright has its own Help target without changing the existing Timeline Bright target', () => {
  const control = createElement('button', { title: 'Toggle bright BPM', 'data-help-entry': 'Instrument bright' }, 'Bright',
    [createElement('span', { class: 'button-text' }, 'Bright')]);
  const help = createHelp('/tap_pad');
  assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(control)), '/help?t=tap_pad&e=instrument+bright&k=button');

  for (const entry of ['instrument+bright', 'bright']) {
    const page = createHelp(`/help?t=tap_pad&e=${entry}&k=button`);
    const instrument = page.addHeading('Bright', 'button', 'Instrument bright');
    const timeline = page.addHeading('Bright', 'button');
    page.scrollToRequestedHelpEntry();
    assert.equal(Boolean(instrument.scrolled), entry === 'instrument+bright');
    assert.equal(Boolean(timeline.scrolled), entry === 'bright');
  }
});

test('shared Settings use canonical names and General Help without replacing local tool targets', () => {
  for (const page of ['/', '/tap_pad', '/audio_player', '/about?t=turntable', '/history?t=clock', '/contact']) {
    const help = createHelp(page);
    const guides = createElement('button', { title: 'Timeline guides', 'data-setting-toggle': 'guides' }, 'Guides');
    const darkMode = createElement('button', { id: 'toggle-mode-button', title: 'Toggle dark mode', 'aria-label': 'Toggle dark mode' }, 'Dark mode');
    const statusBar = createElement('button', { id: 'toggle-footer-button', title: 'Toggle status bar', 'aria-label': 'Toggle status bar' }, 'Status bar');
    const reset = createElement('button', { title: 'Reset to default' }, 'Reset');
    const font = createElement('button', { title: 'Default font size', 'aria-label': 'Font', class: 'knob-control' });
    createElement('div', { id: 'settings-menu-container' }, '', [guides, darkMode, statusBar, reset, font]);
    assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(guides)), '/help?t=index&e=guides&k=option', page);
    assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(darkMode)), '/help?t=index&e=dark+mode&k=option', page);
    assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(statusBar)), '/help?t=index&e=status+bar&k=option', page);
    assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(reset)), '/help?t=index&e=reset&k=button', page);
    assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(font)), '/help?t=index&e=font&k=knob', page);
    help.location.pathname = '/help';
    help.location.search = '?t=index&e=guides&k=option';
    const localGuides = help.addHeading('Guides', 'button');
    const globalGuides = help.addHeading('Guides', 'option');
    help.scrollToRequestedHelpEntry();
    assert.equal(globalGuides.scrolled, true);
    assert.ok(!localGuides.scrolled);
  }
  const help = createHelp('/tap_pad');
  const localReset = createElement('button', { title: 'Reset to default' }, 'Reset');
  assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(localReset)), '/help?t=tap_pad&e=reset&k=button');
});

test('Ctrl+click and Ctrl+Enter still open the real control entry without triggering its action', () => {
  for (const [type, properties] of [['click', { ctrlKey: true }], ['keydown', { key: 'Enter', ctrlKey: true }]]) {
    const help = createHelp('/tap_pad');
    const control = createElement('button', { title: 'Set default BPM' }, 'Set',
      [createElement('span', { class: 'button-text' }, 'Set')]);
    const event = help.dispatch(type, control, properties);
    assert.equal(event.prevented, true);
    assert.equal(event.stopped, true);
    assert.deepEqual(help.assigned, ['/help?t=tap_pad&e=set&k=button']);
  }
});

test('module actions and More have separate, shared General Help destinations', () => {
  const markup = fs.readFileSync(path.join(__dirname, '..', 'js', 'modules.js'), 'utf8');
  for (const classname of ['module-icon-btn', 'module-minimize-btn', 'module-maximize-btn', 'module-fullscreen-btn', 'module-close-btn']) {
    assert.match(markup, new RegExp('<button[^>]*' + classname + '[^>]*data-help-release="index"[^>]*data-help-entry="Module options"'));
  }
  assert.match(markup, /<button[^>]*module-more-btn[^>]*data-help-release="index"[^>]*data-help-entry="More"/);
  const columns = fs.readFileSync(path.join(__dirname, '..', 'js', 'table_columns.js'), 'utf8');
  assert.match(columns, /button\.dataset\.helpEntry = 'More'/);
  const generalHelp = fs.readFileSync(path.join(__dirname, '..', 'help', 'index.php'), 'utf8');
  assert.match(generalHelp, /<h1>Module options <span class="object">button<\/span><\/h1>/);
  assert.match(generalHelp, /<h1>More <span class="object">button<\/span><\/h1>/);
});

test('Turntable RPM presets target the documented RPM buttons entry', () => {
  const markup = fs.readFileSync(path.join(__dirname, '..', 'tools', 'turntable.php'), 'utf8');
  for (const rpm of [8, 16, 22, 33, 45, 78]) {
    assert.match(markup, new RegExp('<button[^>]*id="' + rpm + '-button"[^>]*data-help-entry="RPM"[^>]*data-help-kind="button"'));
  }
  const help = createHelp('/help?t=turntable&e=rpm&k=button');
  const field = help.addHeading('RPM', 'field');
  const preset = help.addHeading('RPM', 'buttons');
  help.scrollToRequestedHelpEntry();
  assert.equal(preset.scrolled, true);
  assert.equal(field.scrolled, undefined);
});

test('Speech and Icons knobs use stable Help entries independently of their changing accessible values', () => {
  const speech = fs.readFileSync(path.join(__dirname, '..', 'tools', 'speech.php'), 'utf8');
  assert.match(speech, /id="speech-<\?= \$id \?>-knob"[^\n]*data-help-entry="<\?= \$label \?>" data-help-kind="field"/);
  const icons = fs.readFileSync(path.join(__dirname, '..', 'tools', 'icons.php'), 'utf8');
  assert.match(icons, /id="icons-grid-size-knob"[^>]*data-help-entry="Grid size"/);
  assert.match(icons, /id="speed-knob"[^>]*data-help-entry="Playback speed"/);
  const help = createHelp('/speech');
  const knob = createElement('button', {class: 'knob-control', title: 'Speech speed', 'aria-label': 'Speed: 2×', 'data-help-entry': 'Speed', 'data-help-kind': 'field'});
  assert.equal(help.getStatusHelpHref(help.getStatusDescriptor(knob)), '/help?t=speech&e=speed&k=field');
});

test('Video Player Help contains stable topics for its actual shared and camera controls', () => {
  const markup = fs.readFileSync(path.join(__dirname, '..', 'help', 'video_player.php'), 'utf8');
  const headings = [...markup.matchAll(/<h1(?: [^>]*)?>([^<]+)/g)]
    .flatMap(([, heading]) => heading.trim().split('/').map(name => name.trim()));
  for (const heading of [
    'Sound', 'Reset', 'Curve', 'Response', 'BPM', 'Note', 'Position', 'Duration', 'Selection', 'Remain',
    'Speed', 'Camera', 'Mic', 'Monitor', 'Record format', 'Export format', 'Volume',
    'Guides', 'Rulers', 'Bright', 'Snap', 'Pan', 'Show markers', 'Show lines', 'Lock',
    'Custom', 'Randomize', 'Clear', 'Auto', 'Load', 'Save', 'Meta', 'Wrap', 'Color'
  ]) assert.ok(headings.includes(heading), heading);
});

test('shared Panel buttons have explicit General Help topics', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'js', 'modules.js'), 'utf8');
  const markup = fs.readFileSync(path.join(__dirname, '..', 'help', 'index.php'), 'utf8');
  for (const [name, entry] of [['speech', 'Speech'], ['download', 'Download'], ['wrap', 'Panel wrap'], ['color', 'Panel color']]) {
    assert.ok(script.includes(`${name}Button.dataset.helpRelease = "index";`));
    assert.ok(script.includes(`${name}Button.dataset.helpEntry = "${entry}";`));
    assert.ok(markup.includes(`data-help-entry="${entry}"`) || markup.includes(`<h1>${entry} <span`));
  }
});

test('point tempo and Synthesizer fields keep tooltips off inputs and stable contextual Help', () => {
  const root = path.join(__dirname, '..');
  const curve = fs.readFileSync(path.join(root, 'tools', 'bpm_curve.php'), 'utf8');
  const slider = curve.match(/<input[^>]*id="point-tempo-slider"[^>]*>/)[0];
  assert.doesNotMatch(slider, /\btitle=/);
  assert.match(slider, /data-help-entry="Point tempo"/);
  const curveScript = fs.readFileSync(path.join(root, 'js', 'bpm_curve.js'), 'utf8');
  assert.match(curveScript, /slider\.dataset\.statusLabel = point/);
  const synth = fs.readFileSync(path.join(root, 'tools', 'synthesizer.php'), 'utf8');
  for (const match of synth.matchAll(/<(?:input|select)\b[^>]*>/gs)) assert.doesNotMatch(match[0], /\btitle="/);
  const synthScript = fs.readFileSync(path.join(root, 'js', 'synthesizer.js'), 'utf8');
  assert.doesNotMatch(synthScript, /\binput\.title\s*=/);
  assert.match(synthScript, /input\.dataset\.helpEntry = helpEntry/);
  assert.match(synthScript, /label\.title = tooltip/);
});

test('added local Help topics use exact stable entry names', () => {
  const root = path.join(__dirname, '..', 'help');
  for (const [tool, entries] of Object.entries({
    audio_calculator: ['Levels'], bpm_calculator: ['Select note', 'Note values'],
    bpm_curve: ['Point tempo', 'Beat volume', 'Tone volume', 'Timeline bright'],
    circle_of_fifths: ['Key','Relative','Signature','Diatonic','Play diminished triad','Timeline bright'],
    drum_machine: ['Timeline bright'], guitar: ['Tuning'], piano: ['Tempo','Timeline bright'],
    notepad: ['Reset'], synthesizer: ['Component','Playback rate','Detune','Buffer loop','Loop start','Loop end','Start time','Stop time',
      'Component parameter','Reset component','Reset sound','Loop','Sound','Pitch','Length','Attack','Release','Brightness','Volume',
      'Playback volume','Guides','Rulers','Bright','Multicolor','Export','Copy']
  })) {
    const content = fs.readFileSync(path.join(root, tool + '.php'), 'utf8');
    const headings = [...content.matchAll(/<h1(?: data-help-entry="([^"]+)")?>([^<]+)/g)]
      .flatMap(([, alias, heading]) => (alias || heading).trim().split('/').map(name => name.trim()));
    for (const expected of entries) assert.ok(headings.includes(expected), tool + ': ' + expected);
  }
});

test('Standalone site pages fall back to General Help', () => {
  for (const page of ['/updates', '/buy_us_coffee', '/about?t=index', '/history?t=metronome']) {
    const help = createHelp(page);
    assert.equal(help.getStatusHelpHref(), '/help?t=index');
    for (const [title, entry] of [['Close Menu', 'Table of contents'], ['Next updates', 'Updates']]) {
      const control = createElement('button', { title, 'data-help-release': 'index', 'data-help-entry': entry });
      const destination = '/help?t=index&e=' + entry.toLowerCase().replaceAll(' ', '+') + '&k=button';
      help.dispatch('mouseover', control);
      assert.equal(help.link.href, destination);
      help.dispatch('click', control, { ctrlKey: true });
      assert.equal(help.assigned.at(-1), destination);
    }
  }
});

test('Explicit status labels support Stats table headings, cells and summary values', () => {
  const help = createHelp('/stats');
  const attrs = { title: 'Estimated unique visitors during the month.', 'data-status-label': 'Visitors: Estimated unique IPs.', 'data-help-entry': 'Stats', 'data-help-kind': 'button', 'data-help-release': 'index' };
  for (const tag of ['th', 'td', 'div']) {
    const control = createElement(tag, attrs, 'Visitors');
    for (const event of ['mouseover', 'focusin', 'pointerdown']) {
      help.dispatch(event, control);
      assert.equal(help.text.textContent, attrs['data-status-label']);
      assert.equal(help.link.href, '/help?t=index&e=stats&k=button');
    }
    help.dispatch('mouseout', control);
    assert.equal(help.text.textContent, 'Ready');
  }
});

test('short Player labels retain their descriptive tooltips and contextual Help links', () => {
  const markup = fs.readFileSync(path.join(__dirname, '..', 'tools/audio_player.php'), 'utf8');
  for (const [release, id, name, tooltip] of [
    ['audio_player', 'monitoring-select', 'Monitor', 'Speaker channel monitoring'],
    ['video_player', 'monitoring-select', 'Monitor', 'Speaker channel monitoring'],
    ['video_player', 'video-microphone', 'Mic', 'Recording microphone']
  ]) {
    assert.ok(markup.includes(`<label for="${id}" title="${tooltip}">${name}:</label>`));
    const label = createElement('label', {for: id, title: tooltip}, name + ':');
    const menu = createElement('select', {id});
    createElement('div', {class: 'pair'}, '', [label, menu]);
    const help = createHelp('/' + release);
    const descriptor = help.getStatusDescriptor(menu);
    assert.equal(descriptor.label, name + ': ' + tooltip + '.');
    assert.equal(help.getStatusHelpHref(descriptor), `/help?t=${release}&e=${name.toLowerCase()}&k=menu`);
    const labelDescriptor = help.getStatusDescriptor(label);
    assert.equal(labelDescriptor.entry, name);
    const helpContent = fs.readFileSync(path.join(__dirname, '..', 'help', release + '.php'), 'utf8');
    assert.ok(helpContent.includes(`<h1>${name} <span class="object">menu</span></h1>`));
    const helpPage = createHelp(help.getStatusHelpHref(labelDescriptor));
    const row = helpPage.addHeading(name, 'menu');
    helpPage.scrollToRequestedHelpEntry();
    assert.equal(row.scrolled, true);
  }
});
