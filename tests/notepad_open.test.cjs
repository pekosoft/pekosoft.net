const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {validate,decode,read,canDrop}=require('../js/notepad.js');

test('Notepad accepts one .txt file including empty MIME, and rejects misleading formats',()=>{
  for (const type of ['','text/plain','text/plain;charset=utf-8','application/octet-stream']) {
    assert.doesNotThrow(()=>validate({name:'NOTE.TXT',type,size:100}));
  }
  for (const file of [
    {name:'photo.jpg',type:'image/jpeg',size:100},
    {name:'photo.txt',type:'image/jpeg',size:100},
    {name:'note.txt',type:'text/plain',size:1024*1024+1}
  ]) assert.throws(()=>validate(file));
  assert.equal(canDrop({items:[{kind:'file',type:'text/plain'}]}),true);
  assert.equal(canDrop({items:[{kind:'file',type:''}]}),true);
  assert.equal(canDrop({items:[{kind:'file',type:'image/png'}]}),false);
  assert.equal(canDrop({items:[{kind:'file',type:'text/plain'},{kind:'file',type:'text/plain'}]}),false);
});

test('Notepad preserves Unicode and line breaks in UTF-8 and BOM-marked UTF-16',async()=>{
  const text='ÆØÅ\r\nHéllo 🎵\rOne\tTwo';
  assert.equal(decode(new TextEncoder().encode(text)),'ÆØÅ\nHéllo 🎵\nOne\tTwo');
  const utf8=Buffer.concat([Buffer.from([239,187,191]),Buffer.from(text,'utf8')]);
  assert.equal(decode(utf8),'ÆØÅ\nHéllo 🎵\nOne\tTwo');
  const utf16=Buffer.concat([Buffer.from([255,254]),Buffer.from(text,'utf16le')]);
  assert.equal(decode(utf16),'ÆØÅ\nHéllo 🎵\nOne\tTwo');
  const utf16be=Buffer.concat([Buffer.from([254,255]),Buffer.from(text,'utf16le').swap16()]);
  assert.equal(decode(utf16be),'ÆØÅ\nHéllo 🎵\nOne\tTwo');
  assert.equal(await read(new File(['plain text'],'note.txt',{type:'text/plain'})),'plain text');
  assert.equal(await read(new File([],'empty.txt',{type:'text/plain'})),'');
});

test('Invalid encoding and binary controls are rejected before replacement',()=>{
  assert.throws(()=>decode(new Uint8Array([0xff,0xd8,0xff])),/Could not read/);
  assert.throws(()=>decode(new Uint8Array([65,0,66])),/binary data/);
  assert.throws(()=>decode(new Uint8Array([65,1,66])),/binary data/);
});

test('Notepad Open is wired to shared Undo and local-only storage, Help and shortcut',()=>{
  const php=fs.readFileSync('tools/notepad.php','utf8');
  assert.match(php,/id="notepad-open-button"/);
  assert.match(php,/id="notepad-file-input"[^>]+accept="\.txt,text\/plain"/);
  const js=fs.readFileSync('js/notepad.js','utf8');
  assert.match(js,/rememberTextChange\(beforeSnapshot, true\)/);
  assert.match(js,/localStorage.setItem\(STORAGE_KEY, text\)/);
  assert.match(js,/document.addEventListener\('drop'/);
  assert.match(fs.readFileSync('help/notepad.php','utf8'),/<h1>Open <span/);
  const shortcuts=JSON.parse(fs.readFileSync('data/tool_shortcuts.json','utf8'));
  assert.ok(shortcuts.notepad.bindings.some(binding=>binding[0]==='O'&&binding[1]==='#notepad-open-button'));
});
