const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const historySource=fs.readFileSync(require.resolve('../js/history.js'),'utf8');
const playerSource=fs.readFileSync(require.resolve('../js/player_history.js'),'utf8');

test('async History waits for restoration before moving position or jumping', async()=>{
    const window={};
    vm.runInNewContext(historySource,{window,console});
    const restored=[];
    const history=new window.PekosoftHistory({asyncRestore:true,restore:async(value)=>{
        await new Promise(resolve=>setImmediate(resolve));
        if(value==='unavailable')return false;
        restored.push(value);return true;
    }});
    history.record('Add','empty','added');
    history.record('Edit','added','edited');
    const pending=history.undo();
    assert.equal(history.position,2);
    assert.equal(await history.undo(),false);
    assert.equal(await pending,true);
    assert.equal(history.position,1);
    await history.goTo(0);
    assert.deepEqual(restored,['added','empty']);
    await history.goTo(2);
    assert.deepEqual(restored,['added','empty','added','edited']);
    history.record('Missing','unavailable','new');
    assert.equal(await history.undo(),false);
    assert.equal(history.position,3);
});

test('playlist history restores the original File and order without deleting new tracks',()=>{
    const context=vm.createContext({});
    vm.runInContext(playerSource,context);
    const a={id:'a',file:{}},b={id:'b',file:{}},c={id:'c',file:{}},newTrack={id:'d'};
    const restore=context.mergeHistoryPlaylist;
    const undone=Array.from(restore([b,c,newTrack],[a,b,c],[b,c]));
    assert.deepEqual(undone,[a,b,c,newTrack]);
    assert.equal(undone[0].file,a.file);
    assert.deepEqual(Array.from(restore(undone,[b,c],[a,b,c])),[b,c,newTrack]);
    // A different tab removed b. Undo must not resurrect that unrelated removal.
    assert.deepEqual(Array.from(restore([c,newTrack],[a,b,c],[b,c])),[a,c,newTrack]);
    assert.deepEqual(Array.from(restore([c,a,b,newTrack],[a,b,c],[c,a,b])),[a,b,c,newTrack]);
});
