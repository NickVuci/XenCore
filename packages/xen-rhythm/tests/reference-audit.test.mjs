import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalBeat,addBeats,subtractBeats,scaleBeats,compareBeats,createReferenceGrid,subdivideReferenceLevel,referencePhases,referenceGuidesInRange,nearestReferenceGuide,referenceSpansAt,serializeReferenceGrid,deserializeReferenceGrid} from '../index.mjs';

test('unequal beats, uneven subdivisions and deeper hierarchy share exact boundaries',()=>{
 const base=createReferenceGrid({period:4,origin:'-1/2',levels:[
  {id:'meter',role:'meter',steps:[4],parentId:'cycle'},
  {id:'group',role:'group',steps:['5/2','3/2'],parentId:'meter'},
  {id:'beat',role:'pulse',steps:['3/2',1,'3/2'],parentId:'group',accents:[2,0,1]}
 ]});
 const sub=subdivideReferenceLevel(base,'beat',{id:'sub',weightsByStep:[[2,1],[1,1],[1,2]]});
 const intermediate=createReferenceGrid({period:base.period,origin:base.origin,levels:[...base.levels,sub]});
 const fine=subdivideReferenceLevel(intermediate,'sub',{id:'fine',weights:[1,1]});
 const g=createReferenceGrid({period:base.period,origin:base.origin,levels:[...intermediate.levels,fine]});
 assert.deepEqual(g.levels[3].steps,['1/1','1/2','1/2','1/2','1/2','1/1']);
 assert.deepEqual(referencePhases(g,{levelIds:['beat']}).map(v=>v.phase),['0/1','3/2','5/2']);
 assert.deepEqual(referencePhases(g,{levelIds:['group']}).map(v=>v.phase),['0/1','5/2']);
 assert.deepEqual(referenceSpansAt(g,1).map(s=>[s.levelId,s.start,s.end]),[
  ['cycle','-1/2','7/2'],['meter','-1/2','7/2'],['group','-1/2','2/1'],
  ['beat','1/1','2/1'],['sub','1/1','3/2'],['fine','1/1','5/4']
 ]);
 assert.equal(referenceSpansAt(g,1,{levelIds:['beat']})[0].accent,'0/1');
 assert.equal(referenceSpansAt(g,1,{levelIds:['sub']})[0].accent,null);
 assert.equal(serializeReferenceGrid(deserializeReferenceGrid(serializeReferenceGrid(g))),serializeReferenceGrid(g));
});

test('independent exact brute-force oracle validates range, directional and nearest queries',()=>{
 const period='7/3',origin='-2/7',levels=[
  {id:'a',role:'pulse',steps:['2/3',1,'2/3'],accents:[1,0,2]},
  {id:'b',role:'group',steps:['1/3',2]}
 ];
 const g=createReferenceGrid({period,origin,levels});
 // Independent enumeration directly from the declared durations, not from engine phases or range queries.
 const expected=new Map();
 for(let k=-8;k<=8;k++){
  for(const level of [{id:'cycle',role:'cycle',steps:[period]},...levels]){
   let offset='0/1';
   for(let i=0;i<level.steps.length;i++){
    const beat=addBeats(addBeats(origin,scaleBeats(period,k)),offset);
    if(!expected.has(beat))expected.set(beat,{beat,cycleIndex:String(k),phase:offset,members:[]});
    expected.get(beat).members.push({levelId:level.id,role:level.role,stepIndex:i,accent:level.accents?canonicalBeat(level.accents[i]):null});
    offset=addBeats(offset,level.steps[i]);
   }
  }
 }
 const ordered=[...expected.values()].sort((a,b)=>compareBeats(a.beat,b.beat));
 const absDistance=(a,b)=>compareBeats(a,b)<0?subtractBeats(b,a):subtractBeats(a,b);
 for(const ids of [undefined,['a'],['b'],['a','b'],['cycle']]){
  const options=ids?{levelIds:ids}:{};
  const oracle=ordered.map(v=>({...v,members:v.members.filter(m=>!ids||ids.includes(m.levelId))})).filter(v=>v.members.length);
  assert.deepEqual(referenceGuidesInRange(g,-5,5,options),oracle.filter(v=>compareBeats(v.beat,-5)>=0&&compareBeats(v.beat,5)<=0));
  for(let i=-36;i<=36;i++){
   const at=canonicalBeat(i+'/12');
   const prev=oracle.filter(v=>compareBeats(v.beat,at)<=0).at(-1);
   const next=oracle.find(v=>compareBeats(v.beat,at)>=0);
   assert.deepEqual(nearestReferenceGuide(g,at,{...options,direction:'previous'}),prev);
   assert.deepEqual(nearestReferenceGuide(g,at,{...options,direction:'next'}),next);
   const cmp=compareBeats(absDistance(at,prev.beat),absDistance(next.beat,at));
   assert.deepEqual(nearestReferenceGuide(g,at,options),cmp<=0?prev:next);
   assert.deepEqual(nearestReferenceGuide(g,at,{...options,tie:'later'}),cmp<0?prev:next);
  }
 }
});

test('a reference accent does not imply an event or a change to temporal geometry',()=>{
 const levels=[{id:'pulse',role:'pulse',steps:[1,1,1,1]}];
 const g=createReferenceGrid({period:4,levels});
 const accent=createReferenceGrid({period:4,levels:[{...levels[0],accents:[0,3,'1/2',1]}]});
 assert.deepEqual(referenceGuidesInRange(g,-4,4).map(x=>x.beat),referenceGuidesInRange(accent,-4,4).map(x=>x.beat));
 assert.deepEqual(referenceSpansAt(accent,1,{levelIds:['pulse']})[0],{levelId:'pulse',role:'pulse',cycleIndex:'0',stepIndex:1,start:'1/1',end:'2/1',duration:'1/1',offset:'0/1',accent:'3/1'});
 assert.throws(()=>createReferenceGrid({period:4,levels:[{...levels[0],amplitude:1}]}));
});
