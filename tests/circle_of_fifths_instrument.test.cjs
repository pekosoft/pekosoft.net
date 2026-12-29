const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"..","js","circle_of_fifths.js"),"utf8");
function element(tag) {
  return {tag, attributes:{}, children:[], dataset:{}, classes:new Set(),
    setAttribute(k,v){this.attributes[k]=v;}, removeAttribute(k){delete this.attributes[k];},
    appendChild(child){if(child.tag==="fragment") this.children.push(...child.children); else this.children.push(child);},
    replaceChildren(){this.children=[];},
    querySelectorAll(){return this.children;},
    classList:{toggle(k,on){if(on) this.owner.classes.add(k);else this.owner.classes.delete(k);}}};
}
function node(tag){let n=element(tag);n.classList.owner=n;return n;}
let frames = new Map(), next=0;
const window={addEventListener(type,callback){callback();},requestAnimationFrame(callback){frames.set(++next,callback);return next;},cancelAnimationFrame(id){frames.delete(id);}};
vm.runInNewContext(source.replace("new CircleOfFifths();","window.CircleOfFifths = CircleOfFifths;"),{window,document:{createElementNS:(_,tag)=>node(tag),createDocumentFragment:()=>node("fragment")},performance:{now:()=>0}});
function tool(){return Object.assign(Object.create(window.CircleOfFifths.prototype),{svg:node("svg"),angularRulerGroup:node("g"),instrumentRulers:true,instrumentBright:false,showSignatures:false});}
test("Angular scale has 5 degree ticks and upright 30 degree labels, starting north",()=>{
  const t=tool();t.renderAngularRuler();
  let ticks=t.angularRulerGroup.children.filter(x=>x.tag==="line"), labels=t.angularRulerGroup.children.filter(x=>x.tag==="text");
  assert.equal(ticks.length,72);assert.equal(labels.length,12);
  assert.equal(labels[0].textContent,"0\u00b0");assert.equal(labels[3].textContent,"90\u00b0");
  assert.equal(labels[0].attributes.x,"320.00");assert.ok(Number(labels[0].attributes.y)<320);
  assert.equal(labels[3].attributes.y,"320.00");assert.ok(Number(labels[3].attributes.x)>320);
  assert.equal(ticks[0].attributes.x1,"320.00");assert.equal(ticks[0].attributes.x2,"320.00");
  assert.equal(t.angularRulerGroup.attributes.display,"inline");
  t.showSignatures=true;t.instrumentBright=true;t.renderAngularRuler();
  assert.ok(t.angularRulerGroup.classes.has("bright-guides"));assert.equal(t.svg.attributes.viewBox,"-80 -80 800 800");
  t.instrumentRulers=false;t.renderAngularRuler();
  assert.equal(t.angularRulerGroup.attributes.display,"none");assert.equal(t.angularRulerGroup.children.length,0);
  assert.equal(t.svg.attributes.viewBox,"-32 -32 704 704");
});
test("Rotation keeps labels upright, does not turn angular scale, and finishes exactly at target",()=>{
  const t=tool(), g=node("g"), label=node("text");
  label.dataset.labelOrigin="translate(320 50)";g.appendChild(label);t.majorGroup=g;
  t.animateWheelRotation(30);
  assert.equal(g.attributes.transform,"rotate(30 320 320)");
  assert.equal(label.attributes.transform,"translate(320 50) rotate(-30)");
  assert.equal(t.angularRulerGroup.attributes.transform,undefined);
  let [id,callback]=frames.entries().next().value;frames.delete(id);callback(120);
  assert.equal(t.wheelRotationAngle,3.75);
  [id,callback]=frames.entries().next().value;frames.delete(id);callback(240);
  assert.equal(t.wheelRotationAngle,0);assert.equal(g.attributes.transform,undefined);
  assert.equal(label.attributes.transform,"translate(320 50)");
  t.animateWheelRotation(-30);t.stopWheelAnimation();
  assert.equal(t.wheelRotationAngle,0);assert.equal(frames.size,0);
});
