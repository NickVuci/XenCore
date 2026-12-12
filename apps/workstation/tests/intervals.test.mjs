import test from 'node:test';
import assert from 'node:assert/strict';
import {degreeLookup,melodicIntervals} from '../intervals.mjs';

const note=(start,pitch,duration=.5)=>({start,duration,pitchCurve:[{pitch}]});
const step=1200/22;
const edo=degreeLookup(9000,1200,Array.from({length:22},(_,i)=>step*i));

test('22edo signed steps span the root and octaves in onset order',()=>{
 const input=[-2,0,5,3,25,25,22,-22].map((n,i)=>note(i,9000+n*step)).reverse();
 const {pairs}=melodicIntervals(input,edo);
 assert.deepEqual(pairs.map(p=>p.steps),[2,5,-2,22,0,-3,-44]);
 assert.ok(Math.abs(pairs[0].cents-2*step)<1e-9);
 assert.equal(input[0].start,7);
});
test('free pitches retain their cents even if both miss the grid by the same amount',()=>{
 const [pair]=melodicIntervals([note(0,9001),note(1,10201)],edo).pairs;
 assert.equal(pair.steps,null);assert.equal(pair.cents,1200);
});
test('unequal steps repeat over their own period and ambiguous degrees stay unlabelled',()=>{
 const lookup=degreeLookup(300,1902,[0,702,1200]);
 assert.equal(lookup(300-702),-1);assert.equal(lookup(300+1902+702),4);
 assert.equal(degreeLookup(0,1200,[0,0])(0),null);
});
test('reject overlap but allow adjacent notes, rests and curves measured at onset',()=>{
 const first=note(0,9100);first.pitchCurve.push({pitch:9350});
 assert.match(melodicIntervals([first,note(.25,9000)]).error,/overlap/);
 assert.deepEqual(melodicIntervals([first,note(.5,9000),note(3,9500)]).pairs.map(p=>p.cents),[-100,500]);
});
