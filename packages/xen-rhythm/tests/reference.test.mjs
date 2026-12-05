import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferenceGrid,validateReferenceGrid,serializeReferenceGrid,deserializeReferenceGrid,equalReferenceLevel,subdivideReferenceLevel,referencePhases,referenceGuidesInRange,nearestReferenceGuide,referenceSpansAt} from '../index.mjs';
const create=()=>{
 const base=createReferenceGrid({period:7,levels:[
  {id:'group',role:'group',steps:[2,2,3],parentId:'cycle',accents:[3,2,2]},
  equalReferenceLevel(7,7,{parentId:'group'})
 ]});
 const swing=subdivideReferenceLevel(base,'pulse',{id:'swing',weights:[2,1]});
 return createReferenceGrid({period:7,levels:[...base.levels,swing]});
};
test('additive grouping, pulse and unequal subdivision hierarchy',()=>{
 const g=create();
 assert.equal(g.levels[2].steps.length,14);
 assert.deepEqual(g.levels[2].steps.slice(0,4),['2/3','1/3','2/3','1/3']);
 assert.deepEqual(referencePhases(g,{levelIds:['group']}).map(p=>p.phase),['0/1','2/1','4/1']);
 assert.deepEqual(referencePhases(g)[0].members.map(m=>m.levelId),['cycle','group','pulse','swing']);
 assert.equal(referencePhases(g)[0].members[1].accent,'3/1');
 assert.equal(referencePhases(g)[0].members[2].accent,null);
});
test('grouping and metre independent; equal and unequal layers coexist',()=>{
 const g=createReferenceGrid({period:6,levels:[{id:'group',role:'group',steps:[3,3]},equalReferenceLevel(6,2,{id:'meter',role:'meter'}),{id:'beats',role:'pulse',steps:[2,2,2]}]});
 assert.deepEqual(referencePhases(g).map(p=>p.phase),['0/1','2/1','3/1','4/1']);
 assert.deepEqual(referencePhases(g)[2].members.map(m=>m.levelId),['group','meter']);
 const altered=subdivideReferenceLevel(g,'beats',{id:'sub',weightsByStep:[[1,1],[2,1],[1,1,1]]});
 assert.deepEqual(altered.steps,['1/1','1/1','4/3','2/3','2/3','2/3','2/3']);
});
test('exact chronological inclusive guide range, negative cycles and coincident identities',()=>{
 const g=create();
 const result=referenceGuidesInRange(g,'-1/3','7/3',{levelIds:['group','pulse','cycle']});
 assert.deepEqual(result.map(p=>p.beat),['0/1','1/1','2/1']);
 assert.equal(result[2].members.length,2);
 assert.deepEqual(referenceGuidesInRange(g,7,7).map(p=>p.cycleIndex),['1']);
 assert.deepEqual(referenceGuidesInRange(g,'1/10','1/9'),[]);
 const shifted=createReferenceGrid({period:2,origin:'1/3',levels:[equalReferenceLevel(2,2)]});
 assert.deepEqual(referenceGuidesInRange(shifted,-1,2).map(p=>[p.beat,p.cycleIndex]),[['-2/3','-1'],['1/3','0'],['4/3','0']]);
});
test('nearest inclusive and directional queries with exact ties',()=>{
 const g=createReferenceGrid({period:1,levels:[{id:'unequal',role:'pulse',steps:['2/3','1/3']}]});
 assert.equal(nearestReferenceGuide(g,'1/3').beat,'0/1');
 assert.equal(nearestReferenceGuide(g,'1/3',{tie:'later'}).beat,'2/3');
 assert.equal(nearestReferenceGuide(g,'-1/6').beat,'-1/3');
 assert.equal(nearestReferenceGuide(g,'-1/6',{tie:'later'}).beat,'0/1');
 assert.equal(nearestReferenceGuide(g,'5/6',{direction:'next'}).beat,'1/1');
 assert.equal(nearestReferenceGuide(g,'2/3',{direction:'previous'}).beat,'2/3');
 assert.equal(nearestReferenceGuide(g,'5/6',{levelIds:['cycle']}).beat,'1/1');
});
test('spans describe structure, not attacks or sounding durations',()=>{
 const g=create(),s=referenceSpansAt(g,'13/3');
 assert.deepEqual(s.map(p=>[p.levelId,p.start,p.end]),[['cycle','0/1','7/1'],['group','4/1','7/1'],['pulse','4/1','5/1'],['swing','4/1','14/3']]);
 assert.equal(referenceSpansAt(g,7)[0].cycleIndex,'1');
 assert.equal(referenceSpansAt(g,-1,{levelIds:['group']})[0].start,'-3/1');
 assert.ok(!('frequencyHz' in s[0])&&!('gain' in s[0]));
});
test('bounded enumeration and arbitrarily distant exact coordinates',()=>{
 const g=createReferenceGrid({period:'1/3'});
 assert.throws(()=>referenceGuidesInRange(g,0,'1000000000000000000000000',{maxGuides:100}));
 assert.equal(referenceGuidesInRange(g,'9007199254740993','9007199254740993')[0].cycleIndex,'27021597764222979');
 assert.equal(referenceGuidesInRange(g,0,1,{maxGuides:4}).length,4);
 assert.throws(()=>referenceGuidesInRange(g,0,1,{maxGuides:3}));
});
test('strict hierarchy, accents, IDs, domain and options validation',()=>{
 const spec={period:4,levels:[{id:'group',role:'group',steps:[2,2]}]};
 for(const l of [{id:'group',role:'pulse',steps:[4]},{id:'cycle',role:'pulse',steps:[4]},{id:'a',role:'invalid',steps:[4]},{id:'a',role:'pulse',steps:[3]},{id:'a',role:'pulse',steps:[1,3],parentId:'group'},{id:'a',role:'pulse',steps:[4],parentId:'a'},{id:'a',role:'pulse',steps:[4],accents:[-1]},{id:'a',role:'pulse',steps:[4],accents:[]},{id:'a',role:'pulse',steps:[4],gain:1}])
  assert.throws(()=>createReferenceGrid({...spec,levels:[...spec.levels,l]}));
 const g=createReferenceGrid(spec);
 assert.throws(()=>referenceGuidesInRange(g,2,1));assert.throws(()=>referencePhases(g,{levelIds:[]}));
 assert.throws(()=>referencePhases(g,{levelIds:Array(1)}));assert.throws(()=>referencePhases(g,{levelIds:['missing']}));assert.throws(()=>referencePhases(g,{levelIds:['group','group']}));
 assert.throws(()=>subdivideReferenceLevel(g,'group',{id:'s',weights:[1],weightsByStep:[[1],[1]]}));
 assert.throws(()=>equalReferenceLevel(4,257));assert.throws(()=>createReferenceGrid({period:0}));
});
test('immutable, deterministic versioned JSON and detached input',()=>{
 const steps=[2,2],g=createReferenceGrid({period:4,levels:[{id:'p',role:'pulse',steps,accents:[1,0]}]});
 steps[0]=9;
 assert.equal(g.levels[0].steps[0],'2/1');
 assert.ok(Object.isFrozen(g)&&Object.isFrozen(g.levels)&&Object.isFrozen(g.levels[0].accents));
 assert.ok(Object.isFrozen(referencePhases(g)[0].members));
 assert.equal(validateReferenceGrid(g),g);
 assert.equal(serializeReferenceGrid(deserializeReferenceGrid(serializeReferenceGrid(g))),serializeReferenceGrid(g));
 assert.throws(()=>validateReferenceGrid({...g,format:'xen-rhythm-reference-v2'}));
 assert.throws(()=>validateReferenceGrid({...g,levels:[{...g.levels[0],steps:[2,2]}]}));
});
test('nearest and range enumeration agree on a deterministic exact sweep',()=>{
 const g=create();
 for(let i=-70;i<=70;i++){
  const beat=i+'/10',a=nearestReferenceGuide(g,beat,{direction:'previous'}),b=nearestReferenceGuide(g,beat,{direction:'next'});
  const list=referenceGuidesInRange(g,a.beat,b.beat);
  assert.equal(list[0].beat,a.beat);assert.equal(list.at(-1).beat,b.beat);
  assert.ok(list.length<=2);
 }
});
