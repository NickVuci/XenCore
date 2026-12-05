import test from 'node:test';import assert from 'node:assert/strict';
import {createGroupedReferenceGrid,appendReferenceSubdivision,createPulseReferenceCollection,transformReferenceGrid,transformReferenceCollection,rotateReferenceGrid,createReferenceGrid,createReferenceCollection,equalReferenceLevel,referenceGuidesInRange,collectionGuidesInRange,referenceSpansAt,cycleStartAlignment,guideCoincidenceFamilies,serializeReferenceGrid,deserializeReferenceGrid,serializeReferenceCollection,deserializeReferenceCollection} from '../index.mjs';
const level=(g,id)=>g.levels.find(l=>l.id===id),sel=(gridId,levelId='pulse')=>({gridId,levelId});
const grouped=()=>createGroupedReferenceGrid({pulses:Array(7).fill('1/2'),groups:[2,2,3],origin:'-1/2',groupAccents:[3,1,2]});
test('additive 2+2+3 and nonisochronous pulse grouping preserve exact durations',()=>{
 const g=grouped();
 assert.equal(g.period,'7/2');assert.equal(g.origin,'-1/2');
 assert.deepEqual(level(g,'group').steps,['1/1','1/1','3/2']);
 assert.deepEqual(level(g,'pulse').steps,Array(7).fill('1/2'));assert.equal(level(g,'pulse').parentId,'group');
 assert.deepEqual(level(g,'group').accents,['3/1','1/1','2/1']);assert.equal(level(g,'pulse').accents,null);
 assert.deepEqual(referenceGuidesInRange(g,'-1/2',3,{levelIds:['group']}).map(x=>x.beat),['-1/2','1/2','3/2','3/1']);
 const uneven=createGroupedReferenceGrid({pulses:['2/3','1/3','3/4','1/4'],groups:[1,3],pulseAccents:[0,1,2,3]});
 assert.equal(uneven.period,'2/1');assert.deepEqual(level(uneven,'group').steps,['2/3','4/3']);
 assert.deepEqual(level(uneven,'pulse').accents,['0/1','1/1','2/1','3/1']);
 assert.equal(level(uneven,'group').accents,null);
 assert.deepEqual(referenceSpansAt(uneven,'2/3',{levelIds:['group','pulse']}).map(s=>s.stepIndex),[1,1]);
 assert.equal(serializeReferenceGrid(deserializeReferenceGrid(serializeReferenceGrid(g))),serializeReferenceGrid(g));
});
test('swing, asymmetric subdivisions and nested per-parent tuplets',()=>{
 const base=createGroupedReferenceGrid({pulses:[1,1],groups:[2]});
 const swing=appendReferenceSubdivision(base,'pulse',{id:'swing',weights:[2,1]});
 assert.deepEqual(level(swing,'swing').steps,['2/3','1/3','2/3','1/3']);
 const nested=appendReferenceSubdivision(swing,'swing',{id:'nested',countsByStep:[3,2,1,2]});
 assert.deepEqual(level(nested,'nested').steps,['2/9','2/9','2/9','1/6','1/6','2/3','1/6','1/6']);
 assert.deepEqual(referenceGuidesInRange(nested,0,2,{levelIds:['nested']}).map(x=>x.beat),['0/1','2/9','4/9','2/3','5/6','1/1','5/3','11/6','2/1']);
 const asymmetric=appendReferenceSubdivision(base,'pulse',{id:'asym',weightsByStep:[[3,2],[1,2,1]]});
 assert.deepEqual(level(asymmetric,'asym').steps,['3/5','2/5','1/4','1/2','1/4']);
 const equal=appendReferenceSubdivision(base,'pulse',{id:'triplet',count:3});
 assert.deepEqual(level(equal,'triplet').steps,Array(6).fill('1/3'));
 assert.equal(base.levels.length,2);assert.equal(swing.levels.length,3);assert.ok(Object.isFrozen(nested));
});
test('3:5 equal-span polyrhythm is distinct from 3 vs 5 polymetre',()=>{
 const poly=createPulseReferenceCollection({period:1,streams:[{id:'three',count:3},{id:'five',count:5}]});
 const selection=[sel('three'),sel('five')];
 assert.deepEqual(collectionGuidesInRange(poly,0,1,{selection}).map(g=>g.beat),['0/1','1/5','1/3','2/5','3/5','2/3','4/5','1/1']);
 assert.deepEqual(guideCoincidenceFamilies(poly,{selection}).families.map(f=>f.phase),['0/1']);
 const metre=createReferenceCollection([{id:'three',grid:createReferenceGrid({period:3,levels:[equalReferenceLevel(3,3)]})},{id:'five',grid:createReferenceGrid({period:5,levels:[equalReferenceLevel(5,5)]})}]);
 assert.deepEqual(cycleStartAlignment(metre),{phase:'0/1',period:'15/1'});
 assert.deepEqual(cycleStartAlignment(poly),{phase:'0/1',period:'1/1'});
 const shifted=createPulseReferenceCollection({period:'3/2',origin:'-1/4',streams:[{id:'a',count:3,phase:'1/6',accents:[0,1,2]},{id:'b',count:5,phase:'-1/6'}]});
 assert.deepEqual(shifted.grids.map(e=>e.grid.origin),['-1/12','-5/12']);
 assert.equal(serializeReferenceCollection(deserializeReferenceCollection(serializeReferenceCollection(shifted))),serializeReferenceCollection(shifted));
});
test('exact affine augmentation/diminution about pivot; accents unaffected',()=>{
 const g=grouped(),x=transformReferenceGrid(g,{factor:'3/2',pivot:1,shift:'1/4'});
 assert.equal(x.period,'21/4');assert.equal(x.origin,'-1/1');
 assert.deepEqual(level(x,'group').steps,['3/2','3/2','9/4']);
 assert.deepEqual(level(x,'group').accents,level(g,'group').accents);
 const back=transformReferenceGrid(x,{factor:'2/3',pivot:1,shift:'-1/6'});
 assert.deepEqual(back,g);assert.equal(transformReferenceGrid(g,{pivot:8}),g);
 const c=createPulseReferenceCollection({period:2,streams:[{id:'a',count:3},{id:'b',count:4,phase:'1/3'}]});
 const scaled=transformReferenceCollection(c,{factor:'1/2',shift:'-2/3'});
 assert.deepEqual(scaled.grids.map(e=>e.grid.origin),['-2/3','-1/2']);
 assert.deepEqual(scaled.grids.map(e=>e.grid.period),['1/1','1/1']);
 assert.deepEqual(scaled.grids.map(e=>e.id),['a','b']);assert.equal(transformReferenceCollection(c),c);
});
test('whole-grid rotation preserves hierarchy, ordered accents and fixed origin',()=>{
 const g=appendReferenceSubdivision(grouped(),'pulse',{id:'swing',weights:[2,1]});
 const x=rotateReferenceGrid(g,1);
 assert.equal(x.origin,g.origin);assert.equal(x.period,g.period);
 assert.deepEqual(level(x,'group').steps,['1/1','3/2','1/1']);
 assert.deepEqual(level(x,'group').accents,['1/1','2/1','3/1']);
 assert.equal(level(x,'pulse').parentId,'group');assert.equal(level(x,'swing').parentId,'pulse');
 assert.deepEqual(rotateReferenceGrid(x,'5/2'),g);assert.equal(rotateReferenceGrid(g,0),g);
 assert.throws(()=>rotateReferenceGrid(g,'1/2'),/common/);assert.throws(()=>rotateReferenceGrid(g,'7/2'),/phase/);
 assert.throws(()=>rotateReferenceGrid(createReferenceGrid({period:4}),1),/common/);
 const shifted=transformReferenceGrid(g,{shift:'1/2'});assert.equal(shifted.origin,'0/1');assert.deepEqual(shifted.levels,g.levels);
});
test('reject invalid, ambiguous and oversized constructions transactionally',()=>{
 const base=createGroupedReferenceGrid({pulses:[1,1],groups:[2]});
 for(const spec of [{pulses:[1,1],groups:[1]},{pulses:[1,1],groups:[3]},{pulses:[0],groups:[1]},{pulses:[1],groups:[0]},{pulses:[1],groups:[1],extra:true},{pulses:[1],groups:[1],pulseAccents:[1,2]}])assert.throws(()=>createGroupedReferenceGrid(spec));
 for(const spec of [{id:'x'},{id:'x',count:2,weights:[1,1]},{id:'x',count:129},{id:'x',countsByStep:[1]},{id:'x',countsByStep:[128,129]},{id:'x',weights:[0,1]},{id:'x',weightsByStep:[[1],[]]},{id:'pulse',count:2},{id:'x',count:1.5}])assert.throws(()=>appendReferenceSubdivision(base,'pulse',spec));
 assert.throws(()=>appendReferenceSubdivision(base,'bad',{id:'x',count:2}));
 for(const spec of [{period:0,streams:[{id:'a',count:1}]},{period:1,streams:[]},{period:1,streams:[{id:'a',count:1},{id:'a',count:2}]},{period:1,streams:[{id:'a',count:0}]}])assert.throws(()=>createPulseReferenceCollection(spec));
 for(const options of [{factor:0},{factor:-1},{factor:.5},{shift:.2},{extra:1}])assert.throws(()=>transformReferenceGrid(base,options));
 assert.equal(base.levels.length,2);
});
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const frac=(n,d)=>{const g=gcd(n,d);return (n/g)+'/'+(d/g);};
// Independent integer-tick enumeration. Inputs use 1/12 beat units. The
// oracle uses cumulative integer sums and periodic repetition, not engine APIs.
test('independent signed-range oracle for unequal groups and nested refinements',()=>{
 const pulses=[3,6,3,9],groups=[2,2],counts=[1,3,1,3],origin=-5,period=21;
 const g=appendReferenceSubdivision(createGroupedReferenceGrid({pulses:pulses.map(t=>frac(t,12)),groups,origin:frac(origin,12)}),'pulse',{id:'nested',countsByStep:counts});
 const levels=[{id:'group',steps:[9,12]},{id:'pulse',steps:pulses},{id:'nested',steps:pulses.flatMap((p,i)=>Array(counts[i]).fill(p/counts[i]))}];
 const expected=new Map();
 for(const l of levels)for(let k=-10;k<=10;k++){
  let tick=origin+k*period;
  for(let i=0;i<l.steps.length;i++){if(!expected.has(tick))expected.set(tick,[]);expected.get(tick).push([l.id,String(k),i]);tick+=l.steps[i];}
 }
 for(let lo=-30;lo<=30;lo+=5)for(let hi=lo;hi<=45;hi+=7){
  const want=[...expected].filter(([t])=>t>=lo&&t<=hi).sort((a,b)=>a[0]-b[0]).map(([t,m])=>[frac(t,12),m]);
  const got=referenceGuidesInRange(g,frac(lo,12),frac(hi,12),{levelIds:levels.map(l=>l.id)}).map(v=>[v.beat,v.members.map(m=>[m.levelId,v.cycleIndex,m.stepIndex])]);
  assert.deepEqual(got,want);
 }
});
test('independent affine and rotation geometry oracle on a signed unequal cycle',()=>{
 const g=createGroupedReferenceGrid({pulses:[1,2,3,2],groups:[2,2],origin:-2,pulseAccents:[0,1,2,3]});
 const scaled=transformReferenceGrid(g,{factor:'3/2',pivot:2,shift:'1/2'}),rotated=rotateReferenceGrid(g,3);
 // Tick units of half beats; map x -> 3*x/2 - 1/2.
 const original=[0,1,3,6],rotatedPhases=[0,3,5,6];
 const expected=(phases,transform)=>{const out=[];for(let k=-8;k<=8;k++)for(const p of phases){const tick=transform(-2+8*k+p);if(tick>=-24&&tick<=48)out.push(frac(tick,2));}return out;};
 assert.deepEqual(referenceGuidesInRange(scaled,-12,24,{levelIds:['pulse']}).map(v=>v.beat),expected(original,x=>3*x-1));
 assert.deepEqual(referenceGuidesInRange(rotated,-12,24,{levelIds:['pulse']}).map(v=>v.beat),expected(rotatedPhases,x=>2*x));
 assert.deepEqual(level(rotated,'pulse').accents,['2/1','3/1','0/1','1/1']);
});
