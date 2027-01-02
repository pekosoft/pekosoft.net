const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/turntable.js'),'utf8');
const {create}=require('../js/turntable_crackle.js');
function target() {
 const listeners=new Map();
 return {value:'',addEventListener(name,cb){listeners.set(name,cb)},fire(name,e={}){listeners.get(name)?.(e)}};
}
test('empty or invalid numeric fields restore the valid motor values on blur',()=>{
 const rpmInput=target(), sprField=target(), dpsField=target();
 const state={rpm:33.333,spr:1.8,dps:199.998};
 const ctx=vm.createContext({rpmInput,sprField,dpsField,state,minRPM:1,maxRPM:100,minSPR:.6,maxSPR:60,torqueMode:true,targetSpeed:33.333,
 updateStateFromRPM(v){state.rpm=v;state.spr=60/v;state.dps=6*v},clearButtonHighlight(){},saveSettings(){}});
 vm.runInContext(source.slice(source.indexOf("rpmInput.addEventListener('input'"),source.indexOf("reverseButton.addEventListener('click'")),ctx);
 for(const [el,bad,expected] of [[rpmInput,'999','33.333'],[sprField,'','1.800'],[dpsField,'-1','199.998']]){
 el.value=bad;el.fire('input');el.fire('blur');assert.equal(el.value,expected);
 }
 assert.equal(ctx.targetSpeed,33.333);
});
test('holding volume cannot start multiple repeaters or survive capture loss',()=>{
 const win=target(), volume=target();
 let starts=0,stops=0,active=0;
 volume.setPointerCapture=()=>{};
 volume.releasePointerCapture=id=>volume.fire('lostpointercapture',{pointerId:id});
 const ctx=vm.createContext({window:win,document:target()});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/pointer_hold.js'),'utf8'),ctx);
 vm.runInContext(source.slice(source.indexOf('function handleHold('),source.indexOf('tempoBend.bindHold(')),ctx);
 ctx.handleHold(()=>{starts++;active++},()=>{stops++;active--},()=>{},volume);
 const event=id=>({button:0,pointerId:id,isPrimary:true,preventDefault(){}});
 volume.fire('pointerdown',event(1));volume.fire('pointerdown',event(2));assert.equal(starts,1);
 volume.fire('lostpointercapture',{pointerId:1});assert.equal(stops,1);assert.equal(active,0);
 volume.fire('pointerdown',event(3));win.fire('blur');assert.equal(stops,2);assert.equal(active,0);
});
test('Crackle remains usable when storage fails',()=>{
 let handlers,attrs={};
 global.window={bindKnobControl(_knob,h){handlers=h;}};
 global.document={createElementNS(){return {setAttribute(){}}}};
 const knob={style:{setProperty(){}},setAttribute(name,value){attrs[name]=value}},dust={toggleAttribute(_n,b){this.hidden=b;},replaceChildren(...children){this.count=children.length}};
 const c=create({knob,dust,storage:{getItem(){throw Error('denied')},setItem(){throw Error('quota')}},getState:()=>({rpm:0,angle:0}),getAudio:()=>({})});
 assert(dust.hidden);assert.doesNotThrow(()=>handlers.end());assert.equal(dust.count,96);assert.equal(attrs['aria-valuenow'],'100');
 assert.doesNotThrow(()=>handlers.home());assert(dust.hidden);
 delete global.window;delete global.document;
});
test('full storage does not interrupt saving Turntable controls',()=>{
 const ctx=vm.createContext({tempoBend:{getOriginal:()=>null},state:{rpm:33.333},localStorage:{setItem(){throw Error('Quota exceeded')} }});
 vm.runInContext(source.slice(source.indexOf('function saveSettings()'),source.indexOf('function loadSettings()')),ctx);
 assert.doesNotThrow(()=>ctx.saveSettings());
});
