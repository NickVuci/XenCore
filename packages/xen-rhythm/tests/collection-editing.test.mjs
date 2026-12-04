import test from 'node:test';import assert from 'node:assert/strict';
import {createReferenceGrid,createReferenceCollection,createPulseReferenceCollection,createConstantTempoMap,createTempoMap,projectCollectionGuides,snapCollectionTime,projectBeat,collectionGuidesInRange} from '../index.mjs';
const c=createPulseReferenceCollection({period:1,streams:[{id:'three',count:3},{id:'five',count:5}]}),m=createConstantTempoMap(120),sel=(gridId,levelId='pulse')=>({gridId,levelId});
test('qualified projected guides retain exact identity and selected members',()=>{
 const g=projectCollectionGuides(c,m,0,.5,{selection:[sel('three'),sel('five')]});
 assert.deepEqual(g.map(v=>v.beat),['0/1','1/5','1/3','2/5','3/5','2/3','4/5','1/1']);
 assert.equal(g[1].exactSeconds,'1/10');assert.deepEqual(g[0].members.map(v=>v.gridId),['three','five']);
 assert.deepEqual(projectCollectionGuides(c,m,0,.5,{selection:[sel('five')]}).map(v=>v.beat),['0/1','1/5','2/5','3/5','4/5','1/1']);
 assert.deepEqual(projectCollectionGuides(c,m,0,1,{selection:'none'}),[]);assert.equal(snapCollectionTime(c,m,0,{selection:[]}),null);
 assert.throws(()=>projectCollectionGuides(c,m,0,1,{selection:[sel('bad')]}));assert.throws(()=>projectCollectionGuides(c,m,0,1,{maxGuides:2}),/limit/i);
 assert.throws(()=>projectCollectionGuides(c,m,0,1,{maxCandidates:2}),/limit/i);
});
test('bounded snapping searches remote bounds, respects direction and ties',()=>{
 const x=createReferenceCollection([{id:'one',grid:createReferenceGrid({period:1})}]);
 assert.equal(snapCollectionTime(x,m,0,{minSeconds:5.1}).beat,'11/1');
 assert.equal(snapCollectionTime(x,m,20,{maxSeconds:4.9}).beat,'9/1');
 assert.equal(snapCollectionTime(x,m,.25).beat,'0/1');assert.equal(snapCollectionTime(x,m,.25,{tie:'later'}).beat,'1/1');
 assert.equal(snapCollectionTime(x,m,.1,{minSeconds:.2,maxSeconds:.3}),null);
 assert.equal(snapCollectionTime(x,m,.1,{direction:'previous',minSeconds:.2}),null);
 assert.equal(snapCollectionTime(x,m,2,{direction:'next',maxSeconds:1}),null);
 assert.equal(snapCollectionTime(x,m,-.25,{direction:'previous'}).beat,'-1/1');
 assert.throws(()=>snapCollectionTime(x,m,1,{minSeconds:2,maxSeconds:1}));
});
test('nonlinear analytic oracle, inclusive rounded endpoints, elapsed distance',()=>{
 const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:2,bpm:120,interpolation:'step'}]});
 const t=b=>2*Math.log1p(b/2);
 const a=projectBeat(map,'1/3'),b=projectBeat(map,'2/5');
 assert.equal(a.exactSeconds,null);
 assert.equal(snapCollectionTime(c,map,(a.seconds+b.seconds)/2-1e-6,{selection:[sel('three'),sel('five')]}).beat,'1/3');
 assert.equal(snapCollectionTime(c,map,(a.seconds+b.seconds)/2+1e-6,{selection:[sel('three'),sel('five')]}).beat,'2/5');
 assert.deepEqual(projectCollectionGuides(c,map,a.seconds,a.seconds).map(x=>x.beat),['1/3']);
 const g=projectCollectionGuides(c,map,0,projectBeat(map,2).seconds);
 assert.ok(g.every(v=>Math.abs(v.seconds-t(Number(v.beat.split('/')[0])/Number(v.beat.split('/')[1])))<1e-12));
});
test('distinct exact guides that collapse to one second are rejected',()=>{
 const x=createReferenceCollection([{id:'A',grid:createReferenceGrid({period:1,origin:1})},{id:'B',grid:createReferenceGrid({period:1,origin:'1000000000000000000001/1000000000000000000000'})}]);
 assert.throws(()=>projectCollectionGuides(x,m,.5,.5),/collapse|precision/);
 assert.throws(()=>snapCollectionTime(x,m,.5),/collapse|precision/);
});
test('independent integer-tick range and nearest oracle at constant tempo',()=>{
 const x=createReferenceCollection([{id:'A',grid:createReferenceGrid({period:'3/4',origin:'-1/4'})},{id:'B',grid:createReferenceGrid({period:'5/4',origin:'1/2'})}]);
 // At 120 BPM each quarter-beat tick is exactly 1/8 second.
 const ticks=Array.from({length:161},(_,i)=>i-80).filter(t=>(t+1)%3===0||(t-2)%5===0);
 for(let lo=-12;lo<=12;lo+=3)for(let hi=lo;hi<=16;hi+=4){
  const got=projectCollectionGuides(x,m,lo/8,hi/8).map(g=>g.seconds);
  assert.deepEqual(got,ticks.filter(t=>t>=lo&&t<=hi).map(t=>t/8));
 }
 for(let i=-20;i<=20;i++){
  const t=i/2;
  for(const direction of ['nearest','previous','next'])for(const tie of ['earlier','later']){
   const expected=ticks.filter(v=>direction==='nearest'||(direction==='previous'?v<=t:v>=t)).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t)||(tie==='earlier'?a-b:b-a))[0];
   assert.equal(snapCollectionTime(x,m,t/8,{direction,tie}).seconds,expected/8);
  }
 }
});
