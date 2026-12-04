import test from 'node:test';import assert from 'node:assert/strict';
import {createReferenceGrid,equalReferenceLevel,createReferenceCollection,validateReferenceCollection,serializeReferenceCollection,deserializeReferenceCollection,withReferenceCollectionGrid,removeReferenceCollectionGrid,collectionGuidesInRange,nearestCollectionGuide,collectionSpansAt,MAX_REFERENCE_GRIDS} from '../index.mjs';
const a=createReferenceGrid({period:3,levels:[equalReferenceLevel(3,3,{accents:[0,1,2]})]});
const b=createReferenceGrid({period:4,origin:1,levels:[equalReferenceLevel(4,2)]});
const c=createReferenceCollection([{id:'A',grid:a},{id:'B',grid:b}]);
const sel=(gridId,levelId)=>({gridId,levelId});
test('collection immutability, stable identities and strict roundtrip',()=>{
 const raw=[{id:'A',grid:a},{id:'B',grid:JSON.parse(JSON.stringify(b))}],x=createReferenceCollection(raw);
 raw[0].id='changed';raw[1].grid.origin='99/1';assert.deepEqual(x,c);
 assert.ok(Object.isFrozen(x)&&Object.isFrozen(x.grids)&&Object.isFrozen(x.grids[0])&&Object.isFrozen(x.grids[1].grid.levels[0].steps));
 assert.equal(validateReferenceCollection(x),x);
 assert.equal(serializeReferenceCollection(deserializeReferenceCollection(serializeReferenceCollection(x))),serializeReferenceCollection(x));
 assert.equal(withReferenceCollectionGrid(c,'A',a),c);
 const changed=withReferenceCollectionGrid(c,'A',b);assert.deepEqual(changed.grids.map(e=>e.id),['A','B']);assert.equal(changed.grids[1].grid,b);
 assert.deepEqual(removeReferenceCollectionGrid(changed,'A').grids.map(e=>e.id),['B']);
 assert.deepEqual(withReferenceCollectionGrid(c,'C',a).grids.map(e=>e.id),['A','B','C']);
 assert.throws(()=>removeReferenceCollectionGrid(c,'unknown'),/Unknown/);
 for(const v of [[{id:'A',grid:a},{id:'A',grid:b}],[{id:'bad id',grid:a}],[{id:'A',grid:a,extra:1}],Array(MAX_REFERENCE_GRIDS+1).fill({id:'A',grid:a}),Array(1)])assert.throws(()=>createReferenceCollection(v));
 assert.throws(()=>validateReferenceCollection({...c,format:'other'}));assert.throws(()=>validateReferenceCollection({...c,extra:0}));assert.throws(()=>deserializeReferenceCollection(null));
 assert.throws(()=>createReferenceCollection([{id:'A',grid:{...a,period:3}}]));
});
test('independent periods, qualified identities, coincident accents, half-open spans',()=>{
 const at=collectionGuidesInRange(c,3,3);
 assert.equal(at.length,1);assert.equal(at[0].beat,'3/1');
 assert.deepEqual(at[0].members.map(m=>[m.gridId,m.levelId,m.cycleIndex,m.phase,m.accent]),[['A','cycle','1','0/1',null],['A','pulse','1','0/1','0/1'],['B','pulse','0','2/1',null]]);
 assert.ok(Object.isFrozen(at)&&Object.isFrozen(at[0])&&Object.isFrozen(at[0].members)&&Object.isFrozen(at[0].members[0]));
 const selection=[sel('B','pulse'),sel('A','pulse')];
 assert.deepEqual(collectionGuidesInRange(c,3,3,{selection})[0].members.map(m=>m.gridId),['A','B']);
 assert.deepEqual(collectionGuidesInRange(c,0,4,{selection:[sel('B','pulse')]}).map(g=>g.beat),['1/1','3/1']);
 assert.deepEqual(collectionSpansAt(c,3,{selection}).map(s=>[s.gridId,s.start,s.end,s.offset]),[['A','3/1','4/1','0/1'],['B','3/1','5/1','0/1']]);
 assert.ok(Object.isFrozen(collectionSpansAt(c,3)[0]));
});
test('none, empty collection, strict selector and direction handling',()=>{
 for(const selection of ['none',[]]){
  assert.deepEqual(collectionGuidesInRange(c,-2,2,{selection}),[]);
  assert.equal(nearestCollectionGuide(c,0,{selection}),null);
  assert.deepEqual(collectionSpansAt(c,0,{selection}),[]);
 }
 const empty=createReferenceCollection();assert.equal(nearestCollectionGuide(empty,0),null);assert.deepEqual(collectionGuidesInRange(empty,0,0),[]);
 for(const selection of [[sel('Z','pulse')],[sel('A','missing')],[sel('A','pulse'),sel('A','pulse')],[{gridId:'A'}],['pulse'],null]){
  assert.throws(()=>collectionGuidesInRange(c,0,2,{selection}));assert.throws(()=>nearestCollectionGuide(c,0,{selection}));assert.throws(()=>collectionSpansAt(c,0,{selection}));
 }
 assert.throws(()=>collectionGuidesInRange(c,2,1,{selection:'none'}));assert.throws(()=>collectionSpansAt(c,0.1,{selection:'none'}));
 assert.throws(()=>nearestCollectionGuide(c,0,{direction:'bad'}));assert.throws(()=>nearestCollectionGuide(c,0,{tie:'bad'}));
});
test('exact directional and tie policies across different grids',()=>{
 const x=createReferenceCollection([{id:'L',grid:createReferenceGrid({period:4,origin:0})},{id:'R',grid:createReferenceGrid({period:4,origin:2})}]);
 for(const [direction,tie,expected] of [['nearest','earlier','0/1'],['nearest','later','2/1'],['previous','later','0/1'],['next','earlier','2/1']])assert.equal(nearestCollectionGuide(x,1,{direction,tie}).beat,expected);
 for(const direction of ['nearest','previous','next'])assert.equal(nearestCollectionGuide(x,2,{direction}).beat,'2/1');
 assert.deepEqual(nearestCollectionGuide(c,3),collectionGuidesInRange(c,3,3)[0]);
});
test('aggregate candidate/member bounds and distinct guide output bounds',()=>{
 const x=createReferenceCollection([{id:'A',grid:a},{id:'B',grid:a}]);
 assert.equal(collectionGuidesInRange(x,0,2,{maxGuides:3,maxCandidates:6,maxMembers:8}).length,3);
 assert.throws(()=>collectionGuidesInRange(x,0,2,{maxCandidates:5}),/aggregate/);
 assert.throws(()=>collectionGuidesInRange(x,0,2,{maxMembers:7}),/aggregate/);
 assert.throws(()=>collectionGuidesInRange(x,0,2,{maxGuides:2}),/guide limit/);
 assert.throws(()=>collectionGuidesInRange(x,-1000000000,1000000000),/aggregate/);
 assert.throws(()=>collectionGuidesInRange(x,0,1,{maxMembers:0}));
 // Exact preflight across negative cycle boundaries, inclusive.
 assert.equal(collectionGuidesInRange(x,-3,-1,{maxCandidates:6,maxMembers:8}).length,3);
 assert.throws(()=>collectionGuidesInRange(x,-3,-1,{maxMembers:7}),/aggregate/);
});
test('huge exact indices and tiny distinct rational guides do not collapse',()=>{
 const n=10n**35n,x=createReferenceCollection([{id:'X',grid:createReferenceGrid({period:'1/3',origin:'-1/7'})},{id:'Y',grid:createReferenceGrid({period:'1/3',origin:'-1/7'})}]);
 const beat=(7n*n-3n)+'/21',g=nearestCollectionGuide(x,beat);
 assert.equal(g.beat,beat);assert.deepEqual(g.members.map(m=>m.cycleIndex),[n.toString(),n.toString()]);
 assert.equal(collectionGuidesInRange(x,beat,beat).length,1);
 const tiny=createReferenceCollection([{id:'A',grid:createReferenceGrid({period:1,origin:0})},{id:'B',grid:createReferenceGrid({period:1,origin:'1/1000000000000000000000'})}]);
 assert.deepEqual(collectionGuidesInRange(tiny,0,'1/1000000000000000000000').map(g=>g.beat),['0/1','1/1000000000000000000000']);
});
// Independent integer-tick oracle: all inputs expressible in quarters. No
// engine phase, nearest, arithmetic or ordinal functions used by the oracle.
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const fraction=t=>{const d=gcd(t,4);return (t/d)+'/'+(4/d);};
test('independent exhaustive signed-range, span and nearest oracle',()=>{
 const specs=[
  {id:'A',period:6,origin:-1,levels:[{id:'pulse',role:'pulse',steps:[2,4],accents:[0,3]},{id:'sub',role:'subdivision',steps:[1,1,2,2]}]},
  {id:'B',period:5,origin:2,levels:[{id:'pulse',role:'pulse',steps:[3,2]}]},
  {id:'C',period:8,origin:-3,levels:[{id:'group',role:'group',steps:[3,5]}]}
 ];
 const input=createReferenceCollection(specs.map(s=>({id:s.id,grid:createReferenceGrid({period:fraction(s.period),origin:fraction(s.origin),levels:s.levels.map(l=>({...l,steps:l.steps.map(fraction)}))})})));
 const selectors=['all',[sel('B','pulse'),sel('A','sub')],[sel('C','cycle'),sel('A','cycle')],'none'];
 for(const selection of selectors){
  const map=new Map(),spanSource=[];
  for(const s of specs)for(const l of [{id:'cycle',role:'cycle',steps:[s.period]},...s.levels]){
   if(selection!=='all'&&(!Array.isArray(selection)||!selection.some(p=>p.gridId===s.id&&p.levelId===l.id)))continue;
   spanSource.push({s,l});
   for(let cycle=-20;cycle<=20;cycle++){
    let phase=0;
    for(let stepIndex=0;stepIndex<l.steps.length;stepIndex++){
     const tick=s.origin+cycle*s.period+phase;
     if(!map.has(tick))map.set(tick,[]);
     map.get(tick).push({gridId:s.id,levelId:l.id,role:l.role,cycleIndex:String(cycle),phase:fraction(phase),stepIndex,accent:l.accents?l.accents[stepIndex]+'/1':null});
     phase+=l.steps[stepIndex];
    }
   }
  }
  const ticks=[...map.keys()].sort((a,b)=>a-b);
  const expected=t=>({beat:fraction(t),members:map.get(t)});
  for(let lo=-12;lo<=12;lo+=3)for(let hi=lo;hi<=15;hi+=4)assert.deepEqual(collectionGuidesInRange(input,fraction(lo),fraction(hi),{selection}),ticks.filter(t=>t>=lo&&t<=hi).map(expected));
  for(let q=-15;q<=15;q++){
   for(const direction of ['previous','next','nearest'])for(const tie of ['earlier','later']){
    const candidates=ticks.filter(t=>direction==='nearest'||(direction==='previous'?t<=q:t>=q)).sort((a,b)=>Math.abs(a-q)-Math.abs(b-q)||(tie==='earlier'?a-b:b-a));
    assert.deepEqual(nearestCollectionGuide(input,fraction(q),{selection,direction,tie}),candidates.length?expected(candidates[0]):null);
   }
   const spans=spanSource.map(({s,l})=>{
    const cycle=Math.floor((q-s.origin)/s.period);let start=s.origin+cycle*s.period,stepIndex=0;
    while(q>=start+l.steps[stepIndex]){start+=l.steps[stepIndex++];}
    return {gridId:s.id,levelId:l.id,role:l.role,cycleIndex:String(cycle),stepIndex,start:fraction(start),end:fraction(start+l.steps[stepIndex]),duration:fraction(l.steps[stepIndex]),offset:fraction(q-start),accent:l.accents?l.accents[stepIndex]+'/1':null};
   });
   assert.deepEqual(collectionSpansAt(input,fraction(q),{selection}),spans);
  }
 }
});
