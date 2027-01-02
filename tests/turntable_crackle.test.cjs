const assert = require('node:assert/strict');
const test = require('node:test');
const {makeDust,countForAmount,makeRevolution,create}=require('../js/turntable_crackle.js');
test('Dust pattern repeats identically and avoids the record label and edge',()=>{
 const a=makeDust(),b=makeDust(); assert.deepEqual(a,b); assert.equal(a.length,96);
 for(const d of a){const r=Math.hypot(d.x-.5,d.y-.5);assert(r>=.23-1e-9&&r<=.475+1e-9);}
 assert.equal(countForAmount(0),0);assert.equal(countForAmount(100),96);
 assert(countForAmount(50)<countForAmount(100));
});
test('Noise impulses are deterministic, bounded, and short',()=>{
 const dots=makeDust().slice(0,12),a=makeRevolution(48000,dots),b=makeRevolution(48000,dots);
 assert.deepEqual(a,b);assert.equal(a.length,48000);assert(a.some(x=>Math.abs(x)>0.001));
 assert(a.every(x=>Math.abs(x)<=.400001)); assert(a.filter(x=>x===0).length>45000);
});
test('Crackle follows RPM and direction and stops at Off or Record Off',()=>{
 let state={rpm:0,angle:90}, sources=[], stored=new Map(), handlers;
 const param=()=>({value:0,setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;},cancelScheduledValues(){}});
 const audio={sampleRate:48000,currentTime:0,state:'running',createGain(){return {gain:param(),connect(){return this},disconnect(){}}},createBuffer(_channels,n){let samples=new Float32Array(n);return {getChannelData:()=>samples}},createBufferSource(){const s={playbackRate:param(),connect(){return this},disconnect(){},start(_when,offset){this.offset=offset},stop(){this.stopped=true}};sources.push(s);return s;}};
 global.window={bindKnobControl(_knob,h){handlers=h;}};
 global.document={createElementNS(_ns,name){return {name,setAttribute(){}}}};
 const knob={style:{setProperty(){}},setAttribute(){}},dust={toggleAttribute(_n,b){this.hidden=b;},replaceChildren(...children){this.count=children.length;this.children=children;}};
 const c=create({knob,dust,storage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},getState:()=>state,getAudio:()=>({audio,destination:{}})});
 assert(dust.hidden);handlers.end();assert.equal(dust.count,96);assert(dust.children.every(d=>d.name==="circle"));assert.equal(sources.length,0);
 state.rpm=33.333;c.tick();assert.equal(sources.length,1);assert.equal(sources[0].offset,.25);assert.equal(sources[0].playbackRate.value,33.333/60);
 state.rpm=45;c.tick();assert.equal(sources.length,1);assert.equal(sources[0].playbackRate.value,.75);
 state.rpm=-45;c.tick();assert(sources[0].stopped);assert.equal(sources[1].offset,.75);
 c.setRecordSize(0);assert(sources[1].stopped);assert(dust.hidden);
 c.setRecordSize(7);c.tick();assert(!dust.hidden);assert.equal(sources.length,3);
 handlers.home();assert(sources[2].stopped);assert(dust.hidden);assert.equal(stored.get('turntable.crackle'),'0');
 delete global.window;delete global.document;
});
