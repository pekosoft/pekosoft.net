const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'data', 'tool_shortcuts.json'), 'utf8'));
const code = fs.readFileSync(path.join(root, 'js', 'tool_shortcuts.js'), 'utf8');

function render(script, uri) {
  return execFileSync('php', ['-r', `
    $_SERVER['DOCUMENT_ROOT'] = $argv[1];
    $_SERVER['SCRIPT_NAME'] = '/' . $argv[2];
    $_SERVER['REQUEST_URI'] = $argv[3];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    parse_str(parse_url($argv[3], PHP_URL_QUERY) ?? '', $_GET);
    require $_SERVER['DOCUMENT_ROOT'] . '/' . $argv[2];`, root, script, uri], { encoding: 'utf8' });
}

test('each tool renders shortcuts and uses the same registry for its Help list', () => {
  const routes = fs.readdirSync(path.join(root, 'tools')).map(file => path.basename(file, '.php')).sort();
  assert.deepEqual(Object.keys(config).sort(), routes);
  for (const tool of routes) {
    const rows = config[tool].bindings;
    assert.ok(rows.length >= 2);
    assert.equal(new Set(rows.map(([key, target]) => key + target)).size, rows.length);
    for (const key of new Set(rows.map(([key]) => key))) {
      assert.equal(new Set(rows.filter(row => row[0] === key).map(row => row[2])).size, 1);
    }
    const page = render(`tools/${tool}.php`, `/${tool}`);
    const json = page.match(/id="tool-shortcut-config" type="application\/json">([^<]+)</);
    assert.ok(json, tool);
    assert.deepEqual(JSON.parse(json[1]), rows.map(row => row.slice(0, 3)));
    const display = {
      Guides: ['G', 'Toggle guides'],
      Rulers: ['Q', 'Toggle rulers'],
      Bright: ['H', 'Toggle brightness']
    };
    const shared = new Set(['tool-guides-button', 'tool-rulers-button', 'tool-bright-button']);
    for (const footer of page.matchAll(/<div class="module-footer[^"]*">([\s\S]*?)<\/div>/g)) {
      const names = [];
      for (const [, tag, name] of footer[1].matchAll(/(<button\b[^>]*>)(?:(?!<\/button>)[\s\S])*?<span class="button-text">(Guides|Rulers|Bright)<\/span>/g)) {
        if (/\shidden(?:\s|>)/.test(tag)) continue;
        names.push(name);
        const id = tag.match(/\bid="([^"]+)"/)[1];
        const [key, title] = display[name];
        assert.ok(tag.includes(`title="${title}"`), `${tool}: ${id} tooltip`);
        if (!shared.has(id)) assert.ok(rows.some(row => row[0] === key && row[1] === '#' + id && row[2] === title), `${tool}: ${id} shortcut`);
      }
      assert.deepEqual(names, Object.keys(display).filter(name => names.includes(name)), `${tool}: display button order`);
    }
    const help = render('help.php', `/help?t=${tool}`);
    assert.match(help, /<h1>Keyboard shortcuts<\/h1>/);
    for (const [key, , action, locations] of rows) {
      assert.match(key, /^[A-Z0-9]$/);
      assert.ok(help.includes(`<kbd>${key}</kbd> ${action}`), `${tool}: ${key}`);
      const individual = help.slice(0, help.indexOf('<h1>Keyboard shortcuts'));
      if (locations.length) assert.match(individual, new RegExp(`<kbd title="[^"]+">${key}</kbd>`), `${tool}: individual Help for ${key}`);
    }
    assert.doesNotMatch(help, /<keyb>/);
  }
  assert.doesNotMatch(render('help.php', '/help?t=index'), /id="tool-shortcut-config"/);
  assert.match(render('help.php', '/help?t=speech'), /\/icons\.svg\?v=\d+#keyboard/);
});

test('tool letters honor focus, editing, native activation, disabled controls and the settings toggle', () => {
  const actions = [];
  const handlers = {};
  const settings = new Map();
  const attributes = new Map([['title', 'Start playback']]);
  let notifyTitle;
  class Element {
    closest(selector) { return this[field(selector)] ? this : null; }
    matches() { return this.enabled; }
    getClientRects() { return this.visible ? [1] : []; }
    getAttribute(key) { return attributes.get(key) ?? null; }
    setAttribute(key, value) { attributes.set(key, value); }
    hasAttribute(key) { return attributes.has(key); }
    removeAttribute(key) { attributes.delete(key); }
    click() { actions.push('click'); }
  }
  function field(selector) {
    if (selector.startsWith('body > ')) return 'scope';
    if (selector.startsWith('input,')) return 'editor';
    return 'hidden';
  }
  const scope = new Element();
  scope.scope = true;
  const button = new Element();
  button.enabled = true;
  button.visible = true;
  const toggle = {
    classList: { toggle() {} },
    setAttribute() {},
    addEventListener: (type, fn) => { handlers.toggle = fn; }
  };
  const ctx = {
    window: { addEventListener() {} },
    localStorage: { getItem: key => settings.get(key), setItem: (key, value) => settings.set(key, value) },
    getComputedStyle: () => ({ visibility: 'visible' }),
    Element,
    MutationObserver: class {
      constructor(callback) { notifyTitle = () => callback([{ target: button }]); }
      observe() {}
    },
    document: {
      readyState: 'complete',
      getElementById: id => ['legacy-shortcut-tooltips','site-shortcut-config'].includes(id) ? null : id === 'toggle-tool-shortcuts' ? toggle : { textContent: '[["P","#play","Play"]]' },
      querySelector: selector => selector === '#play' ? button : null,
      querySelectorAll: () => [],
      addEventListener: (type, fn) => { handlers[type] = fn; }
    }
  };
  vm.runInNewContext(code, ctx);
  const press = (properties = {}) => handlers.keydown({ key: 'p', target: scope, preventDefault() { actions.push('prevent'); }, ...properties });
  press({ target: new Element() });
  scope.editor = true;
  press();
  scope.editor = false;
  for (const properties of [{ key: 'Enter' }, { key: ' ' }, { key: 'Tab' }, { ctrlKey: true }, { altKey: true }, { shiftKey: true }, { metaKey: true }, { repeat: true }, { isComposing: true }, { defaultPrevented: true }]) {
    press(properties);
  }
  button.enabled = false;
  press();
  button.enabled = true;
  button.visible = false;
  press();
  button.visible = true;
  assert.deepEqual(actions, []);
  press({ key: 'P' });
  assert.deepEqual(actions, ['prevent','click']);
  assert.equal(attributes.get('aria-keyshortcuts'), 'P');
  assert.equal(attributes.get('title'), 'Start playback (P)');
  button.setAttribute('title', 'Pause playback');
  notifyTitle();
  notifyTitle();
  assert.equal(attributes.get('title'), 'Pause playback (P)');
  handlers.toggle();
  press();
  assert.equal(settings.get('global.tool_shortcuts'), 'off');
  assert.equal(attributes.has('aria-keyshortcuts'), false);
  assert.equal(attributes.get('title'), 'Pause playback');
  assert.deepEqual(actions, ['prevent','click']);
});

test('Site shortcut registry is rendered on tools and non-tool pages and documented in General Help', () => {
  const site = JSON.parse(fs.readFileSync(path.join(root,'data','site_shortcuts.json'),'utf8'));
  for (const [file,url] of [['index.php','/'],['tools/metronome.php','/metronome'],['help.php','/help?t=index']]) {
    const page=render(file,url);
    assert.deepEqual(JSON.parse(page.match(/id="site-shortcut-config" type="application\/json">([^<]+)/)[1]),site);
  }
  const help=render('help.php','/help?t=index');
  for (const [key,,,action] of site) assert.ok(help.includes('<kbd>'+key+'</kbd> '+action));
});

test('Global Alt+T and Alt+S work outside modules, use the visible open/close control, and respect editing and disabled shortcuts', () => {
  const actions=[], handlers={}, storage=new Map();
  class Element {
    constructor(name,open=false){this.name=name;this.visible=true;this.attrs=new Map([['title',name],['aria-expanded',String(open)]]);}
    closest(s){return s.startsWith('input,') && this.editor ? this : null;}
    matches(){return true;} getClientRects(){return this.visible?[1]:[];}
    getAttribute(k){return this.attrs.get(k)??null;}
    setAttribute(k,v){this.attrs.set(k,v);}
    removeAttribute(k){this.attrs.delete(k);}
    click(){actions.push(this.name);}
  }
  const menu=new Element('Menu'),menuClose=new Element('Close menu'),settings=new Element('Settings'),settingsClose=new Element('Close settings'),page=new Element('Body');
  menuClose.visible=false;settingsClose.visible=false;
  const elements={'#toggle-menu-button':menu,'#toggle-menu-close-button':menuClose,'#toggle-settings-panel-button':settings,'#toggle-settings-panel-close-button':settingsClose};
  const toggle={setAttribute(){},classList:{toggle(){}},addEventListener(t,f){handlers.toggle=f}};
  const context={Element,window:{addEventListener(){}},getComputedStyle:()=>({visibility:'visible'}),localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},document:{
    readyState:'complete',getElementById:id=>id==='toggle-tool-shortcuts'?toggle:id==='site-shortcut-config'?{textContent:fs.readFileSync(path.join(root,'data','site_shortcuts.json'),'utf8')}:null,
    querySelector:s=>elements[s]||null,querySelectorAll:()=>[],addEventListener:(t,f)=>handlers[t]=f
  }};
  vm.runInNewContext(code,context);
  const press=(key,extra={})=>handlers.keydown({key,altKey:true,target:page,preventDefault(){actions.push('prevent')},...extra});
  assert.equal(menu.getAttribute('aria-keyshortcuts'),'Alt+T');assert.equal(settingsClose.getAttribute('aria-keyshortcuts'),'Alt+S');
  press('t');press('s');
  menu.setAttribute('aria-expanded','true');menu.visible=false;menuClose.visible=true;
  press('t');
  page.editor=true;press('s');page.editor=false;
  for(const extra of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{repeat:true},{isComposing:true},{defaultPrevented:true},{altKey:false}]) press('s',extra);
  handlers.toggle();press('t');assert.equal(menu.getAttribute('aria-keyshortcuts'),null);
  assert.deepEqual(actions,['prevent','Menu','prevent','Settings','prevent','Close menu']);
});
