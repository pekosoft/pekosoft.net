const {test}=require('node:test');
const assert=require('node:assert/strict');
const details=require('../js/audio_playlist_details');
const {measureIntegrated}=require('../js/loudness_meter');

test('optional fields keep their header order and distinguish source data, override and absent values',()=>{
    assert.deepEqual(details.fields,['artist','title','album','key','lufs','sampleRate','bitrate','year','genre']);
    const item={size:96000,duration:2,trackDetails:{artist:'Tag',key:'Am',sampleRate:96000,lufs:-15.231},trackOverrides:{artist:'Edited'}};
    assert.equal(details.display(item,'artist').text,'Edited');
    assert.equal(details.display(item,'title').text,'');
    assert.equal(details.display(item,'sampleRate').text,'96000');
    assert.equal(details.display(item,'bitrate').text,'384');
    assert.equal(details.display(item,'lufs').text,'-15.2');
    assert.equal(details.normalize(item).trackOverrides.artist,'Edited');
    assert.equal(details.display({trackDetails:{lufs:null}},'lufs').text,'');
    assert.equal(details.display({trackDetails:{sampleRate:null}},'sampleRate').text,'');
    assert.equal(details.display({trackDetails:{bitrate:2304},duration:1,size:1},'bitrate').text,'2304');
});

test('offline loudness is BS.1770 gated programme loudness, not an RMS estimate',async()=>{
    const rate=48000, length=rate*4, tone=Float32Array.from({length},(_,i)=>Math.sin(2*Math.PI*1000*i/rate)*10**(-23/20));
    const buffer={sampleRate:rate,length,numberOfChannels:2,getChannelData:()=>tone};
    assert.ok(Math.abs(await measureIntegrated(buffer)+23)<0.1);
    assert.equal(await measureIntegrated({...buffer,getChannelData:()=>new Float32Array(length)}),null);
    assert.equal(await measureIntegrated({...buffer,length:100}),null);
    assert.equal(await measureIntegrated({...buffer,numberOfChannels:3}),null);
});
