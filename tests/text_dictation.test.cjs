const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { insertTranscript, bind } = require('../js/text_dictation.js');

function editor(value, position = value.length) {
  const events = [];
  return {
    value, selectionStart: position, selectionEnd: position, events,
    dispatchEvent(event) { events.push(event.type); },
    setRangeText(text, start, end) {
      this.value = this.value.slice(0, start) + text + this.value.slice(end);
      this.selectionStart = this.selectionEnd = start + text.length;
    }
  };
}

test('dictation inserts at end of selection without overwriting text and follows normal input history', () => {
  const field = editor('Hello world', 5);
  field.selectionStart = 0;
  insertTranscript(field, ' lovely');
  assert.equal(field.value, 'Hello lovely world');
  insertTranscript(field, 'day');
  assert.equal(field.value, 'Hello lovely day world');
  assert.deepEqual(field.events, ['beforeinput', 'input', 'beforeinput', 'input']);
});

test('recognition starts only on click, inserts final results once, stops and safely ignores stale results', () => {
  let run;
  const status = [];
  class Recognition {
    constructor() { run = this; }
    start() { this.started = true; }
    stop() { this.stopped = true; }
    abort() { this.aborted = true; }
  }
  global.window = { webkitSpeechRecognition: Recognition, addEventListener() {} };
  global.document = { documentElement: { lang: 'en' } };
  Object.defineProperty(global, 'navigator', { configurable: true, value: { language: 'nb-NO' } });
  const attributes = {};
  const classes = new Set();
  let click;
  const button = {
    classList: { toggle(name, value) { value ? classes.add(name) : classes.delete(name); } },
    setAttribute(key, value) { attributes[key] = value; },
    addEventListener(_, callback) { click = callback; }
  };
  const field = editor('Note.');
  const controller = bind(button, field, { status: text => status.push(text) });
  assert.equal(run, undefined);
  click();
  assert.equal(run.started, true);
  assert.equal(run.lang, 'nb-NO');
  assert.equal(attributes['aria-pressed'], 'true');
  const interim = Object.assign([{transcript:'temp'}], {isFinal:false});
  const final = Object.assign([{transcript:'first'}], {isFinal:true});
  const second = Object.assign([{transcript:'second'}], {isFinal:true});
  run.onresult({resultIndex:0,results:[interim]});
  assert.equal(field.value,'Note.');
  run.onresult({resultIndex:0,results:[final]});
  run.onresult({resultIndex:0,results:[final,second]});
  assert.equal(field.value,'Note. first second');
  click();
  assert.equal(run.stopped,true);
  run.onend();
  assert.equal(attributes['aria-pressed'],'false');
  run.onresult({resultIndex:2,results:[final,second,second]});
  assert.equal(field.value,'Note. first second');
  click();
  run.onerror({error:'not-allowed'});
  assert.equal(attributes['aria-pressed'],'false');
  assert.match(status.at(-1),/permission/);
  click();
  controller.abort();
  assert.equal(run.aborted,true);
  assert.equal(classes.has('button-on'),false);
  window.webkitSpeechRecognition = undefined;
  bind(button, field);
  assert.equal(button.disabled,true);
  assert.match(button.title,/unavailable/);
  delete global.window;
  delete global.document;
  delete global.navigator;
});

test('both text tools use shared microphone dictation control and Help', () => {
  for (const tool of ['notepad','speech']) {
    const php = fs.readFileSync(`tools/${tool}.php`,'utf8');
    assert.match(php,/text_dictation\.js/);
    assert.match(php,/Dictate/);
    assert.match(fs.readFileSync(`help/${tool}.php`,'utf8'), /Dictate/);
    assert.match(fs.readFileSync(`js/${tool}.js`,'utf8'), /PekoDictation/);
  }
  const notepad = fs.readFileSync('tools/notepad.php','utf8');
  assert.ok(notepad.indexOf('notepad-dictate-button') < notepad.indexOf('notepad-speech-button'));
  assert.match(notepad,/icons\.svg#wrap_text/);
  assert.match(notepad,/notepad-fixed-width-button/);
  assert.match(fs.readFileSync('css/notepad.css','utf8'), /Consolas, monospace/);
});
