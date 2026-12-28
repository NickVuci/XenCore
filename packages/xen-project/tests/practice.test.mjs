import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPractice,practiceGrade,practiceTake,practiceBeats,PRACTICE_WINDOWS} from '../index.mjs';
import {createEvent,pitchAt} from '../../xen-music/index.mjs';
import {createConstantTempoMap,createTempoMap,createReferenceGrid,beatToSeconds} from '../../xen-rhythm/index.mjs';
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
/** Notes from [id, start, key, duration, voice, bar]. */
const notes=list=>list.map(([id,start,key,duration=.5,voice='a',bar=1])=>({id,start,key,duration,voice,bar}));
// A bass note under two of the melody, then a chord, then the bass again alone.
const piece=()=>notes([['b1',0,0,1,'low'],['m1',0,10],['m2',.5,12],['b2',1,-5,1,'low'],['m3',1,7],['m4',1.01,14],['b3',2,-5,1,'low',2]]);

test('step by step, the notes that begin together are due until all are held',()=>{
 const p=createPractice(piece());assert.equal(p.steps,4);assert.deepEqual(p.guide(),{now:['b1','m1'],next:['m2']});
 assert.deepEqual(p.press('x',10),{kind:'part',notes:['m1']});assert.deepEqual(p.guide().now,['b1']);
 // Let go of too early, it is due again.
 assert.equal(p.release('x'),null);assert.deepEqual(p.guide().now,['b1','m1']);p.press('x',10);
 assert.deepEqual(p.press('y',0),{kind:'step',notes:['b1','m1'],result:'clean'});assert.deepEqual(p.guide(),{now:['m2'],next:['b2','m3','m4']});assert.equal(p.at,.5);
 // The keys of the step before may stay down, or come again.
 assert.equal(p.press('z',10).kind,'repeat');assert.equal(p.press('w',12).kind,'step');assert.deepEqual(p.guide().now,['b2','m3','m4']);
});
test('a wrong key holds the step up until it is let go, and a tap of one is a slip',()=>{
 const p=createPractice(piece());assert.equal(p.press('x',3).kind,'wrong');p.press('a',0);assert.equal(p.press('b',10).kind,'part','not while the wrong one is down');
 assert.deepEqual(p.release('x'),{kind:'step',notes:['b1','m1'],result:'slip'});assert.equal(p.wrong,1);assert.equal(p.streak,0);
 p.press('c',12);for(const k of [-5,7,14])p.press('d'+k,k);assert.equal(p.step,3);
 // The same key twice in a row takes two presses.
 assert.deepEqual(p.guide().now,['b3']);assert.equal(p.press('d-5',-5),null,'it is down already');p.release('d-5');assert.equal(p.press('e',-5).kind,'step');
 assert.equal(p.finished,true);assert.equal(p.press('f',1),null);const s=p.summary();assert.deepEqual([s.accuracy,s.grade,s.wrong,s.longest],[.75,'C',1,3]);assert.deepEqual(s.counts,{clean:3,slip:1});
 assert.deepEqual(s.voices,[{voice:'low',notes:3,accuracy:2/3},{voice:'a',notes:4,accuracy:3/4}]);assert.deepEqual(s.weakest,{bar:1,notes:6,accuracy:4/6});
});
test('steps can be gone back and passed over',()=>{
 const p=createPractice(piece());p.press('a',0);p.press('b',10);p.go(1);assert.equal(p.step,2);assert.equal(p.results.get('m2'),'slip');p.go(-2);assert.equal(p.step,0);assert.equal(p.results.size,0);
 p.go(-5);assert.equal(p.step,0);p.go(99);assert.equal(p.step,3);assert.equal(p.finished,false);
 const none=createPractice([]);assert.equal(none.finished,true);assert.equal(none.press('a',0),null);assert.equal(none.summary().accuracy,1);assert.deepEqual(none.guide(),{now:[],next:[]});
});

test('in time, a press is worth how near it is to its note',()=>{
 const line=notes([['a',1,0],['b',2,2],['c',3,4],['d',4,5]]),p=createPractice(line,{mode:'time'}),{perfect,great,good}=PRACTICE_WINDOWS;
 const at=[1+perfect-.001,2-great+.001,3+good-.001];assert.deepEqual([0,2,4].map((k,i)=>{const r=p.press(i,k,at[i]);return [r.kind,r.result,r.notes[0]];}),[['hit','perfect','a'],['hit','great','b'],['hit','good','c']]);
 assert.equal(p.press('x',5,3.7).kind,'early');assert.equal(p.press('y',4,3.2).kind,'repeat');assert.equal(p.press('z',9,3.9).kind,'wrong');
 assert.deepEqual(p.advance(4.17),[],'it can still arrive');assert.deepEqual(p.advance(4.2),[{kind:'miss',notes:['d']}]);assert.equal(p.press('w',5,4.3).kind,'late');assert.equal(p.finished,true);
 const s=p.summary();near(s.accuracy,(1+.75+.4+0)/5);assert.equal(s.grade,'D');assert.deepEqual(s.counts,{perfect:1,great:1,good:1,miss:1});assert.equal(s.wrong,1);assert.equal(s.timing.count,3);near(s.timing.mean,(perfect-great+good-.001)/3);
});
test('late presses never take the next note with the same key, and one press plays both of two together',()=>{
 const p=createPractice(notes([['a',1,0],['b',1.2,0],['c',2,3,.5,'x'],['d',2,3,.5,'y']]),{mode:'time'});assert.deepEqual(p.press(1,0,1.09).notes,['a']);assert.deepEqual(p.press(2,0,1.25).notes,['b']);assert.deepEqual(p.press(3,3,2.01).notes,['c','d']);assert.equal(p.summary().accuracy,(.4+.75+2)/4);
});
test('a player who is always late by as much can have that taken off',()=>{
 const late=createPractice(notes([['a',1,0]]),{mode:'time',offset:.1});assert.equal(late.press(1,0,1.11).result,'perfect');near(late.summary().timing.mean,.01);
 const p=createPractice(notes([['a',1,0]]),{mode:'time',offset:.1});assert.deepEqual(p.advance(1.25),[]);assert.equal(p.advance(1.3).length,1);
});
test('the notes to play now are lit from when they are heard, and the next ones before',()=>{
 const p=createPractice(piece().map(n=>({...n,start:n.start+4})),{mode:'time'});assert.deepEqual(p.guide(0),{now:[],next:[]},'not yet');assert.deepEqual(p.guide(1.5),{now:[],next:['b1','m1']});assert.deepEqual(p.guide(4),{now:['b1','m1'],next:['m2']});
 p.press(1,10,4);assert.deepEqual(p.guide(4.1).now,['b1']);p.advance(4.3);assert.deepEqual(p.guide(4.3).now,[]);
});
test('long notes are let go of early before most of them has sounded',()=>{
 const p=createPractice(notes([['a',0,0,2],['b',3,0,2],['c',6,0,.2]]),{mode:'time'});p.press(1,0,0);assert.deepEqual(p.release(1,1),{kind:'short',notes:['a']});p.press(2,0,3);assert.equal(p.release(2,4.3),null);p.press(3,0,6);assert.equal(p.release(3,6.01),null);assert.equal(p.summary().short,1);
});
test('grades, and what can not be practised',()=>{
 assert.deepEqual([1,.9,.89,.8,.7,.69,0].map(practiceGrade),['A','A','B','B','C','D','D']);assert.throws(()=>createPractice([],{mode:'x'}),/unknown mode/);
});

test('a take is a part of the piece at another speed, after a lead',()=>{
 const e=(id,start,duration,curve=[[0,6900]])=>createEvent({id,start,duration,amplitude:.1,pitchCurve:curve.map(([offsetSeconds,pitch])=>({offsetSeconds,pitch}))}),all=[e('a',0,1),e('b',1,1),e('c',2,2,[[0,6900],[1,7000],[2,7200]]),e('d',3,1)];
 const whole=practiceTake(all);assert.deepEqual(whole.events,all);
 const t=practiceTake(all,{from:1,to:3.5,speed:.5,lead:2});assert.deepEqual(t.events.map(x=>[x.id,x.start,x.duration]),[['b',2,2],['c',4,3],['d',6,1]]);near(t.toRun(3),6);near(t.toPiece(6),3);
 // What is cut or slowed keeps its pitch at each moment.
 for(const s of [2,2.5,3,3.4])near(pitchAt(t.events[1],t.toRun(s)-t.events[1].start),pitchAt(all[2],s-2),1e-6);
 assert.throws(()=>practiceTake(all,{speed:0}),/nothing to play/);assert.throws(()=>practiceTake(all,{from:2,to:2}),/nothing to play/);
});
test('it is counted in for about a bar, wherever it begins',()=>{
 const map=createConstantTempoMap(120),four=createReferenceGrid({period:4,origin:0,levels:[{id:'pulse',role:'pulse',parentId:'cycle',steps:['1/1','1/1','1/1','1/1'],accents:null}]}),times=list=>list.map(b=>+b.at.toFixed(3));
 for(const grid of [four,null]){
  const all=practiceBeats({tempoMap:map,grid,from:0,to:4});assert.deepEqual(times(all.beats),[0,.5,1,1.5,2,2.5,3,3.5]);assert.deepEqual(all.beats.filter(b=>b.accent).map(b=>b.at),[0,2]);assert.deepEqual(all.bars.map(b=>[b.bar,b.start,b.end]),[[1,0,2],[2,2,4]]);
  assert.deepEqual(times(all.count),[-2,-1.5,-1,-.5]);assert.deepEqual(all.count.map(b=>b.accent),[true,false,false,false]);
  // From the third beat of the second bar: its first two, after the last two of the bar before.
  const part=practiceBeats({tempoMap:map,grid,from:3,to:4});assert.deepEqual(times(part.count),[1,1.5,2,2.5]);assert.deepEqual(part.count.map(b=>b.accent),[false,false,true,false]);assert.deepEqual(part.bars.map(b=>b.bar),[2]);
 }
 const three=practiceBeats({from:1,to:4});assert.equal(three.count.length,4);near(three.count[0].at,1-2.4);assert.deepEqual(three.bars,[]);
 // A tempo that changes: bars are where the map has them.
 const ramp=createTempoMap({startSeconds:0,points:[{beat:0,bpm:60,interpolation:'step'},{beat:4,bpm:120,interpolation:'step'}]}),b=practiceBeats({tempoMap:ramp,grid:four,from:4,to:6});assert.equal(b.bars[0].bar,2);near(b.bars[0].start,beatToSeconds(ramp,4));assert.deepEqual(times(b.count),[2,2.5,3,3.5]);
});
