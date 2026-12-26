const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { normalizeSong } = require('../js/metronome_playlist.js');
const source = fs.readFileSync(require.resolve('../js/metronome.js'), 'utf8');

test('Song normalization retains only playable rhythm settings', () => {
  assert.deepEqual(normalizeSong({id:'a',name:' Song ',bpm:75.1234,signature:'7/8',beat:'sticks',accent:false,mutedBeats:[6,6,-1,1,7,'2']}), {
    id:'a',name:'Song',bpm:75.123,signature:'7/8',beat:'sticks',accent:false,mutedBeats:[1,6]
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
