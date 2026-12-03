import test from 'node:test';
import assert from 'node:assert/strict';
import {audibleContextTime} from '../index.mjs';
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);
const context=(extra={})=>({state:'running',currentTime:10,baseLatency:.02,outputLatency:.08,...extra});
test('output timestamp projects onto the current performance time without double compensation',()=>{
  close(audibleContextTime(context({getOutputTimestamp:()=>({contextTime:9.7,performanceTime:4950})}),5000),9.75);
});
test('missing, zero or failing timestamp uses reported latency',()=>{
  for(const getOutputTimestamp of [undefined,()=>({contextTime:0,performanceTime:0}),()=>{throw Error('unsupported');},()=>({contextTime:11,performanceTime:5000})])
    close(audibleContextTime(context({getOutputTimestamp}),5000),9.9);
});
test('bounds and unsupported latency values',()=>{
  close(audibleContextTime(context({currentTime:.01}),5000),0);
  close(audibleContextTime(context({baseLatency:undefined,outputLatency:NaN}),5000),10);
  close(audibleContextTime(context({getOutputTimestamp:()=>({contextTime:9.99,performanceTime:4000})}),5000),10);
});
test('inactive clock holds rather than advancing or extrapolating',()=>{
  for(const c of [null,context({state:'suspended'}),context({state:'closed'}),context({currentTime:NaN})])
    assert.equal(audibleContextTime(c,5000),null);
});

test('stale or wrong-origin output timestamps fall back to reported latency',()=>{
  for(const performanceTime of [1,9000,1700000000000])
    close(audibleContextTime(context({getOutputTimestamp:()=>({contextTime:0,performanceTime})}),5000),9.9);
});
