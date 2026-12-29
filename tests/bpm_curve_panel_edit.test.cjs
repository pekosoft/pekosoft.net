const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/bpm_curve.js','utf8');
const Curve = vm.runInNewContext(source+'\nBPMCurve',{window:{addEventListener(){},syncControlMenuKnob(){}},document:{activeElement:null}});
const plain = v => JSON.parse(JSON.stringify(v));

test('Curve point text reproduces exact times, tempos and per-point curve types',()=>{
  const points=[
    {time:0,bpm:115.273847,curve:'linear'},
    {time:3.18273847,bpm:129.528473,curve:'logarithmic'},
    {time:11.2718273,bpm:0,curve:'exponential'}
  ];
  const state=Object.assign(Object.create(Curve.prototype),{points,defaultCurve:'sinusoid'});
  const data=plain(Curve.parseCurveText(state.curveText()));
  assert.deepEqual(data,{duration:points.at(-1).time,points});
  assert.throws(()=>Curve.parseCurveText('Beat: 1, 0s: 100 bpm [linear]\nBeat: 2, 5s: 281 bpm [linear]'),/range/);
  assert.throws(()=>Curve.parseCurveText('Beat: 1, 1s: 100 bpm [linear]\nBeat: 2, 5s: 100 bpm [linear]'),/start at 0/);
  assert.throws(()=>Curve.parseCurveText('Beat: 1, 0s: 100 bpm [unknown]\nBeat: 2, 5s: 100 bpm [linear]'),/Unknown curve/);
});

test('Values parses editable fields and ignores derived Beats/Points',()=>{
  const fields=plain(Curve.parseValuesText('Curve: duration: 10s\nBpm: 118.5\nBeats: 900\nPoints: 400\nPosition: 2s\nHz: 440\nDuration: 11s\nCurve: LINEAR'));
  assert.deepEqual(fields,{bpm:118.5,position:2,hz:440,duration:11,curve:'linear'});
  assert.throws(()=>Curve.parseValuesText('Duration: 0s'),/range/);
  assert.throws(()=>Curve.parseValuesText('Bpm: fish'),/number/);
  assert.throws(()=>Curve.parseValuesText('Bpm: 100\nBpm: 120'),/Duplicate/);
});

test('Editable JSON round trips and rejects invalid or corrupted linked ends atomically',()=>{
  const data={format:'pekosoft.bpm_curve',version:1,duration:9.234578,referenceHz:441.234,linkEnds:false,points:[
    {time:0,bpm:98.1718,curve:'sinusoid'},
    {time:9.234578,bpm:120.1718,curve:'linear'}
  ]};
  assert.deepEqual(plain(Curve.parseCurveFile(JSON.stringify(data))),{
    duration:data.duration,referenceHz:data.referenceHz,linkEnds:false,points:data.points
  });
  assert.throws(()=>Curve.parseCurveFile(JSON.stringify({...data,linkEnds:true})),/Linked endpoint/);
  assert.throws(()=>Curve.parseCurveFile(JSON.stringify({...data,format:'other'})),/supported/);
  assert.throws(()=>Curve.parseCurveFile(JSON.stringify({...data,duration:8})),/Invalid time/);
});

test('Values apply Duration, Position, BPM and interpolation with one undo and no derived edits',()=>{
  let undos=0, renders=0, stops=0;
  const initial=[{id:1,time:0,bpm:120,curve:'linear'},{id:2,time:10,bpm:120,curve:'linear'}];
  const curve=Object.assign(Object.create(Curve.prototype),{
    points:initial,durationSeconds:10,playPosition:0,pointIdSeed:3,referenceHz:440,
    minBpm:0,maxBpm:280,defaultCurve:'sinusoid',curveSelect:{value:'linear'},
    isAllPointsSelected:false,selectedPointId:null,areEndsLinked:false,
    recordUndoState(){undos++},stopPlayback(){stops++},render(){renders++},syncCurveSelectToSelection(){}
  });
  curve.applyValues({duration:20,position:5,bpm:150,curve:'exponential',hz:500});
  assert.equal(undos,1);assert.equal(renders,1);assert.equal(stops,1);
  assert.equal(curve.points.length,3);
  assert.deepEqual(plain(curve.points.map(({time,bpm,curve})=>({time,bpm,curve}))),[
    {time:0,bpm:120,curve:'linear'},{time:5,bpm:150,curve:'exponential'},{time:20,bpm:120,curve:'linear'}
  ]);
  assert.equal(curve.referenceHz,400);
  assert.throws(()=>curve.applyValues({position:25}),/Position/);
  assert.equal(undos,1);
});

test('Dirty drafts survive automatic renderSummary updates',()=>{
  const curve=Object.assign(Object.create(Curve.prototype),{
    durationSeconds:10,panelDirty:true,infoText:{value:'draft'},panelBaseline:'original'
  });
  curve.renderSummary();
  assert.equal(curve.infoText.value,'draft');
  assert.equal(curve.panelBaseline,'original');
});

test('Extremely long editable curves retain their data but grid beat sampling stays bounded',()=>{
  const curve=Object.assign(Object.create(Curve.prototype),{
    durationSeconds:36000, maxBpm:280, sampleBpmAt:()=>120,
    points:[{time:0,bpm:120,curve:'linear'},{time:36000,bpm:120,curve:'linear'}]
  });
  const stride=Math.max(1,Math.ceil(curve.getDuration()*curve.maxBpm/60/4096));
  const beats=curve.getBeatTimes(stride);
  assert.ok(beats.length<=4097);
  assert.equal(beats[0],0);
  assert.ok(Math.abs(beats[1]-stride*.5)<1e-6);
  assert.throws(()=>Curve.validateCurve([{time:0,bpm:120,curve:'linear'},{time:1e100,bpm:120,curve:'linear'}],1e100),/time range/);
});
