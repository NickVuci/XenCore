import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalBeat,addBeats,subtractBeats,scaleBeats,compareBeats,beatsToSecondsExact,secondsToBeatsExact,evaluateRhythmValue,beatsToSeconds,secondsToBeats,createRhythmCycle,validateRhythmCycle,cycleDuration,cycleOnsets,rotateRhythmCycle,locateBeat,subdivideDuration,serializeRhythmCycle,deserializeRhythmCycle,MAX_CYCLE_STEPS} from '../index.mjs';
test('exact additive arithmetic and strict inputs',()=>{
 assert.equal(canonicalBeat('6/8'),'3/4');
 assert.equal(addBeats('1/3','1/6'),'1/2');
 assert.equal(subtractBeats(0,'1/7'),'-1/7');
 assert.equal(scaleBeats('2/3','9/4'),'3/2');
 assert.equal(compareBeats('1/3','2/6'),0);
 assert.equal(canonicalBeat('9007199254740993'),'9007199254740993/1');
 for(const v of [.5,NaN,Infinity,9007199254740992,'0.5','1/0',null,'1e-3'])assert.throws(()=>canonicalBeat(v));
});
test('exact and numerical tempo conversions remain separate',()=>{
 assert.equal(beatsToSecondsExact('7/3',120),'7/6');
 assert.equal(secondsToBeatsExact('7/6',120),'7/3');
 assert.equal(beatsToSecondsExact('-1/3','225/2'),'-8/45');
 assert.equal(evaluateRhythmValue('-1/4'),-.25);
 assert.equal(evaluateRhythmValue(0),0);
 assert.equal(beatsToSeconds(3,120),1.5);assert.equal(secondsToBeats(1.5,120),3);
 for(const b of [0,-1,NaN,Infinity])assert.throws(()=>beatsToSeconds(1,b));
 assert.throws(()=>beatsToSecondsExact(1,0));assert.throws(()=>secondsToBeats(Number.MAX_VALUE,120));
});
test('uniform, additive and unequal cycles preserve onset structure',()=>{
 const uniform=createRhythmCycle([1,1,1,1]);
 assert.equal(cycleDuration(uniform),'4/1');assert.deepEqual(cycleOnsets(uniform),['0/1','1/1','2/1','3/1']);
 const additive=createRhythmCycle([3,2,3]);assert.equal(cycleDuration(additive),'8/1');assert.deepEqual(cycleOnsets(additive),['0/1','3/1','5/1']);
 const swing=createRhythmCycle(['2/3','1/3']);assert.equal(cycleDuration(swing),'1/1');assert.deepEqual(cycleOnsets(swing),['0/1','2/3']);
 assert.deepEqual(cycleOnsets(rotateRhythmCycle(additive,-1)),['0/1','3/1','6/1']);
 assert.equal(rotateRhythmCycle(additive,3),additive);
});
test('phase, boundaries, negative time and origins',()=>{
 const c=createRhythmCycle([3,2,3]);
 assert.deepEqual(locateBeat(c,5),{cycleIndex:'0',phase:'5/1',stepIndex:2,offsetInStep:'0/1',stepDuration:'3/1'});
 assert.deepEqual(locateBeat(c,8),{cycleIndex:'1',phase:'0/1',stepIndex:0,offsetInStep:'0/1',stepDuration:'3/1'});
 assert.deepEqual(locateBeat(c,-1),{cycleIndex:'-1',phase:'7/1',stepIndex:2,offsetInStep:'2/1',stepDuration:'3/1'});
 assert.equal(locateBeat(c,4,1).stepIndex,1);
 assert.equal(locateBeat(createRhythmCycle(['1/3']), '9007199254740993').cycleIndex,'27021597764222979');
});
test('weighted subdivision conserves duration exactly',()=>{
 assert.deepEqual(subdivideDuration(1,[2,1]),['2/3','1/3']);
 assert.deepEqual(subdivideDuration('5/7',[1,1,1]),['5/21','5/21','5/21']);
 assert.equal(subdivideDuration('1/7',[1,2,3,4]).reduce(addBeats,'0/1'),'1/7');
});
test('immutable canonical data and strict validation',()=>{
 const steps=[1,'2/3'],c=createRhythmCycle(steps);steps[0]=9;
 assert.ok(Object.isFrozen(c)&&Object.isFrozen(c.steps)&&Object.isFrozen(cycleOnsets(c)));
 assert.deepEqual(deserializeRhythmCycle(serializeRhythmCycle(c)),c);
 assert.equal(validateRhythmCycle(c),c);
 assert.deepEqual(c.steps,['1/1','2/3']);
 for(const s of [[],[0],[-1],[.5],['1/0'],Array(1),Array(MAX_CYCLE_STEPS+1).fill(1)])assert.throws(()=>createRhythmCycle(s));
 for(const value of [{format:'xen-rhythm-cycle-v2',steps:['1']},{format:'xen-rhythm-cycle-v1',steps:[1]},{...c,extra:0},null])assert.throws(()=>validateRhythmCycle(value));
 assert.throws(()=>rotateRhythmCycle(c,.5));
});
test('repeated subdivisions retain exact phase',()=>{
 const c=createRhythmCycle(Array(31).fill('1/31'));
 assert.equal(cycleDuration(c),'1/1');
 for(let i=-128;i<=128;i++){
   const p=locateBeat(c,addBeats(i,'17/31'));
   assert.equal(p.cycleIndex,String(i));assert.equal(p.stepIndex,17);assert.equal(p.offsetInStep,'0/1');
 }
});
