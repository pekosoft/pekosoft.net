const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { normalizeSong,parseDuration,formatDuration,summarizeDurations,SongDurationClock } = require('../js/metronome_playlist.js');
const source = fs.readFileSync(require.resolve('../js/metronome.js'), 'utf8');

test('Song normalization retains only playable rhythm settings', () => {
  assert.deepEqual(normalizeSong({id:'a',name:' Song ',bpm:75.1234,signature:'7/8',beat:'sticks',accent:false,mutedBeats:[6,6,-1,1,7,'2']}), {
    id:'a',name:'Song',bpm:75.123,signature:'7/8',beat:'sticks',accent:false,durationSeconds:0,mutedBeats:[1,6]
  });
  for (const data of [{bpm:0},{bpm:321},{signature:'63/8'},{beat:'unavailable'}]) {
    assert.equal(normalizeSong({bpm:75,signature:'4/4',beat:'click',...data}),null);
  }
});

test('Recalling a song preserves the user volume and sound and recalls all rhythm settings, including muted beats', () => {
  const calls = [];
  const ctx = vm.createContext({
    getValidatedBPM:()=>90, lastValidBPM:90, tempoBend:{getOriginal:()=>null},
    getSignatureLabel:()=>ctx.signatureSelect.value, signatureSelect:{value:'4/4'}, beatSoundSelect:{value:'click'},
    isPlaying:false, accentOn:true, soundVolume:70, isSoundOn:false, mutedBeatIndexes:new Set(), playlistDownbeat:false,
    stopMetronome:()=>calls.push('stop'), finishTempoBend:()=>calls.push('bend'), normalizeMutedBeatIndexes:()=>{},
    updateBPM:(bpm,persist)=>calls.push(['bpm',bpm,persist]),window:{syncControlMenuKnob:()=>{}},
    updateToggleButtons:()=>{},redrawTimeline:()=>{},saveSettings:()=>calls.push('save'),startMetronome:()=>calls.push('start')
  });
  vm.runInContext(source.slice(source.indexOf('function captureMetronomeRhythm()'),source.indexOf('function saveSettings()')),ctx);
  const song={bpm:125.125,signature:'6/8',beat:'sticks',accent:false,mutedBeats:[0,3]};
  ctx.recallMetronomeRhythm(song);
  assert.equal(ctx.signatureSelect.value,'6/8');assert.equal(ctx.beatSoundSelect.value,'sticks');assert.equal(ctx.accentOn,false);
  assert.deepEqual([...ctx.mutedBeatIndexes],[0,3]);assert.equal(ctx.soundVolume,70);assert.equal(ctx.isSoundOn,false);assert.equal(ctx.playlistDownbeat,true);
  assert.deepEqual(calls,['stop','bend',['bpm',125.125,false],'save']);
  ctx.recallMetronomeRhythm(song,true);
  assert.equal(calls.at(-1),'start');
});

test('Song durations migrate to manual and accept safe seconds or minutes:seconds', () => {
  const base={bpm:120,signature:'4/4',beat:'click'};
  assert.equal(normalizeSong(base).durationSeconds,0);
  assert.equal(normalizeSong({...base,durationSeconds:225}).durationSeconds,225);
  assert.equal(normalizeSong({...base,durationSeconds:-1}).durationSeconds,0);
  assert.equal(parseDuration('3:45'),225);
  assert.equal(parseDuration('225'),225);
  assert.equal(parseDuration('1:02:03'),3723);
  assert.equal(parseDuration(''),0);
  for (const value of ['3:99','-3','1.5','abc','25:00:00']) assert.equal(parseDuration(value),null);
  assert.equal(formatDuration(225),'3:45');
});

test('Song duration uses only elapsed audio-clock time and resets on manual selection or Stop', () => {
  const clock=new SongDurationClock();
  clock.start('one',10);
  assert.equal(clock.deadline(5),15);
  assert.equal(clock.deadline(0),Infinity);
  clock.pause(12);
  assert.equal(clock.elapsed,2);
  assert.equal(clock.deadline(5),Infinity);
  clock.start('one',30);
  assert.equal(clock.deadline(5),33);
  clock.start('two',32);
  assert.equal(clock.deadline(5),37);
  clock.reset('two');
  assert.equal(clock.elapsed,0);
  assert.equal(clock.deadline(5),Infinity);
});

test('Playlist total includes all timed songs and counts untimed songs separately', () => {
  assert.deepEqual(summarizeDurations([]), {total:0,untimed:0});
  assert.deepEqual(summarizeDurations([{durationSeconds:225},{durationSeconds:0},{durationSeconds:150}]), {total:375,untimed:1});
  assert.deepEqual(summarizeDurations([{durationSeconds:0}]), {total:0,untimed:1});
});

test('Playlist song transport describes the current action when playing and paused', () => {
  const playlistSource = fs.readFileSync(require.resolve('../js/metronome_playlist.js'), 'utf8');
  const start = playlistSource.indexOf('    function updateButtons()');
  const end = playlistSource.indexOf('    function select(', start);
  const attributes = new Map();
  const icon = { setAttribute(name, value) { attributes.set('icon-' + name, value); } };
  const button = { title: '', classList: { toggle() {} }, setAttribute(name, value) { attributes.set(name, value); }, querySelector() { return icon; } };
  const song = { id: 'one' };
  let active = true;
  const ctx = vm.createContext({ selectedIndex: () => 0, failed: false, songs: [song], add: {}, control: () => ({}),
    body: { rows: [{ dataset: { songId: 'one' }, querySelector: () => button }] }, playingSong: () => active });
  vm.runInContext(playlistSource.slice(start, end), ctx);
  ctx.updateButtons();
  assert.equal(button.title, 'Pause song');
  assert.equal(attributes.get('aria-label'), 'Pause song');
  assert.equal(attributes.get('aria-pressed'), 'true');
  assert.equal(attributes.get('icon-href'), '/icons.svg#pause');
  active = false;
  ctx.updateButtons();
  assert.equal(button.title, 'Play song');
  assert.equal(attributes.get('aria-label'), 'Play song');
  assert.equal(attributes.get('aria-pressed'), 'false');
  assert.equal(attributes.get('icon-href'), '/icons.svg#play');
});

test('Timed totals include only enabled gaps after songs that advance automatically', () => {
  const songs = [{durationSeconds:60}, {durationSeconds:0}, {durationSeconds:90}, {durationSeconds:30}];
  assert.deepEqual(summarizeDurations(songs, true), {total:186, untimed:1});
  assert.deepEqual(summarizeDurations(songs, false), {total:180, untimed:1});
  assert.deepEqual(summarizeDurations([{durationSeconds:20}], true), {total:20, untimed:0});
});

function gapFixture(gapOn = true) {
  const playlistSource = fs.readFileSync(require.resolve('../js/metronome_playlist.js'), 'utf8');
  const songs = [{id:'one',durationSeconds:2},{id:'two',durationSeconds:3}];
  const songClock = new SongDurationClock(), gapClock = new SongDurationClock();
  let index = 0, now = 0, completed = 0, gapStarts = 0;
  const ctx = vm.createContext({ songs, songClock, gapClock, gapOn, GAP_SECONDS:3,
    waitingForNext: () => gapClock.id !== null, clearGap: () => gapClock.reset(),
    get selected() { return songs[index].id; }, selectedIndex: () => index, selectedSong: () => songs[index],
    select(id) { index=songs.findIndex(song=>song.id===id); songClock.reset(id); songClock.start(id,now); },
    beginMetronomePlaylistGap() { gapStarts++; },
    stopMetronome() { completed++; }, updateButtons() {}, show() {} });
  vm.runInContext(playlistSource.slice(playlistSource.indexOf('    globalThis.metronomePlaylistTransport = {'),playlistSource.indexOf('    function clearSongs()')),ctx);
  const t=ctx.metronomePlaylistTransport;
  return {t,ctx, at(value){ now=value; return t.advanceIfDue(value); },
    stats(){return {index,completed,gapStarts};}};
}
test('Gap begins at the song boundary, pauses, resumes remaining time and never follows the last song', () => {
  const {t,at,stats}=gapFixture();
  t.start(10);
  assert.equal(at(11.99),false); assert.equal(t.isGap(),false);
  assert.equal(at(12.05),false); assert.equal(t.isGap(),true);
  assert.deepEqual(stats(),{index:0,completed:0,gapStarts:1});
  t.pause(13); t.start(20);
  assert.equal(at(21.99),false); assert.equal(at(22),true);
  assert.equal(t.isGap(),false); assert.equal(stats().index,1);
  assert.equal(at(24.99),false); assert.equal(at(25),true);
  assert.deepEqual(stats(),{index:1,completed:1,gapStarts:1});
});

test('Gap off advances immediately, disabling during a gap skips it, and Stop cancels it', () => {
  const a=gapFixture(false); a.t.start(0);
  assert.equal(a.at(2),true); assert.deepEqual(a.stats(),{index:1,completed:0,gapStarts:0});
  const b=gapFixture(true); b.t.start(0); b.at(2); b.ctx.gapOn=false;
  assert.equal(b.at(2.1),true); assert.equal(b.stats().index,1);
  const c=gapFixture(true); c.t.start(0); c.at(2); c.t.reset();
  assert.equal(c.t.isGap(),false); c.t.start(10); assert.equal(c.at(11),false); assert.equal(c.stats().index,0);
});
