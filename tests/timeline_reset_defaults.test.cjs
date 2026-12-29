const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const vm=require('node:vm');
const tap=fs.readFileSync('js/tap_pad.js','utf8');
const bpm=fs.readFileSync('js/bpm_calculator.js','utf8');

function section(source,start,end) {
  const first=source.indexOf(start), last=source.indexOf(end,first);
  assert.ok(first>=0&&last>first);
  return source.slice(first,last);
}

function fixture(slug,globalGuides,globalRulers) {
  const values=new Map([['global.guides',String(globalGuides)],['global.rulers',String(globalRulers)],[slug+'.rulers',String(!globalRulers)]]);
  const states={rulers:!globalRulers,guides:!globalGuides,pressed:null,redraw:0,registry:null};
  const guideButton={
    classList:{toggle(name,on){states.guides=on;}},
    setAttribute(name,value){states.pressed=value;}
  };
  const no=()=>{};
  const button={addEventListener(name,callback){states.reset=callback;}};
  const context=vm.createContext({
    localStorage:{getItem:key=>values.get(key)??null,removeItem:key=>values.delete(key),setItem:(key,value)=>values.set(key,String(value))},
    window:{matchMedia:()=>({matches:false}),PekoRulers:{getGlobal:()=>values.get('global.rulers')==='true'},
      PekoGuides:{getGlobal:()=>values.get('global.guides')==='true',syncPageRegistry:()=>{states.registry=states.guides;}}},
    document:{getElementById:id=>id==='reset-button'?button:null},
    resetButton:button,btnGuides:guideButton,guidesButton:guideButton,
    tapTimelineRulers:{setVisible(on,persist){states.rulers=on;assert.equal(persist,false);}},
    bpmTimelineRulers:{setVisible(on,persist){states.rulers=on;assert.equal(persist,false);}},
    timelineFollow:{setEnabled:no,reset:no},
    tapHistory:[],averageBpm:0,currentBpmInput:{},averageBpmInput:{},tapsInput:{},tapButton:{},tapPadText:{},
    instrumentBrightKey:'tap_pad.bright',timerEnabled:false,showCurrentLine:false,showAverageLine:false,showTargetLine:false,
    showTimelinePlayhead:false,showGuides:!globalGuides,followTimeline:false,hapticMode:true,blinkMode:true,isSoundOn:false,soundVolume:0,
    TIMER_DEFAULT_ENABLED:true,CURRENT_LINE_DEFAULT_ENABLED:true,AVERAGE_LINE_DEFAULT_ENABLED:true,TARGET_LINE_DEFAULT_ENABLED:true,
    tapAudioContext:null,beatSoundSelect:null,toneTypeSelect:null,volumeSlider:null,btnHaptic:{classList:{remove:no}},
    stopTapPlayback:no,applySetDefaultBpmButtonUI:no,setTargetValue:no,getDefaultTargetValue:()=>120,
    applyTimerButtonUI:no,applyLineButtonsUI:no,applyTimelineControlButtons:no,applyBlinkButtonUI:no,
    applyBrightButtonUI:no,applySoundButtonUI:no,redrawTimeline(){states.redraw++;},
    stopPlayback:no,timelineStartTime:0,state:{},createColumnPresetColumns:()=>({}),reducedMotionDefault:false,
    resultTable:{},calculateValues(){states.redraw++;values.set('bpm_calculator.state',JSON.stringify({showGuides:context.state.showGuides}));},
    updateMasterOutputMute:no,updateSoundButton:no,updateLoopButton:no,updatePlayheadButton:no,updateFollowButton:no
  });
  return {context,states,values};
}

for(const [guides,rulers] of [[true,false],[false,true]]) {
  test('Tap Pad Reset restores live Guides='+guides+' and Rulers='+rulers+' without changing reference-line defaults',()=>{
    const {context,states,values}=fixture('tap_pad',guides,rulers);
    values.set('tap_pad.show_guides',String(!guides));
    vm.runInContext(section(tap,'function applyGuidesButtonUI()','if (btnGuides) {')+
      section(tap,'document.getElementById("reset-button").addEventListener','targetInput.addEventListener("input"'),context);
    states.reset();
    assert.equal(context.showGuides,guides);
    assert.equal(states.guides,guides);assert.equal(states.pressed,String(guides));assert.equal(states.registry,guides);
    assert.equal(states.rulers,rulers);assert.equal(values.has('tap_pad.rulers'),false);assert.equal(values.has('tap_pad.show_guides'),false);
    assert.equal(values.get('global.guides'),String(guides));assert.equal(values.get('global.rulers'),String(rulers));
    assert.equal(context.showCurrentLine,true);assert.equal(context.showAverageLine,true);assert.equal(context.showTargetLine,true);
    assert.ok(states.redraw>0);
  });

  test('BPM Calculator Reset reads live Guides='+guides+' and Rulers='+rulers+' and clears the ruler override',()=>{
    const {context,states,values}=fixture('bpm_calculator',!guides,!rulers);
    vm.runInContext(section(bpm,'function createDefaultState()','let state = createDefaultState();')+
      section(bpm,'function updateGuidesButton()','function updateFollowButton()')+
      section(bpm,"resetButton.addEventListener('click'",'// HOLD'),context);
    // Change global preferences after initial page initialization.
    values.set('global.guides',String(guides)); values.set('global.rulers',String(rulers));
    values.set('bpm_calculator.rulers',String(!rulers));
    states.reset();
    assert.equal(context.state.showGuides,guides);assert.equal(states.guides,guides);assert.equal(states.pressed,String(guides));
    assert.equal(states.registry,guides);assert.equal(states.rulers,rulers);assert.equal(values.has('bpm_calculator.rulers'),false);
    assert.equal(JSON.parse(values.get('bpm_calculator.state')).showGuides,guides);
    assert.equal(values.get('global.guides'),String(guides));assert.equal(values.get('global.rulers'),String(rulers));
    assert.ok(states.redraw>0);
  });
}
