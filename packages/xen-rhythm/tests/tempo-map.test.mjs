import test from 'node:test';
import assert from 'node:assert/strict';
import {createTempoMap,createConstantTempoMap,validateTempoMap,serializeTempoMap,deserializeTempoMap,beatToSecondsExact,secondsToBeatExact,beatSpanSecondsExact,tempoAtBeatExact,beatToSeconds,secondsToBeat,tempoAtBeat,createReferenceGrid,equalReferenceLevel,referenceGuidesInRange,evaluateRhythmValue,MAX_TEMPO_POINTS} from '../index.mjs';
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
const twoPoint=(bpm1,bpm2,interpolation,width=4)=>createTempoMap({points:[{beat:0,bpm:bpm1,interpolation},{beat:width,bpm:bpm2,interpolation:'step'}]});
test('constant tempo, arbitrary signed anchors, exact and numerical roundtrip',()=>{
 const m=createConstantTempoMap('225/2',{beat:'-3/2',seconds:'1/7'});
 assert.equal(beatToSecondsExact(m,'-3/2'),'1/7');
 assert.equal(beatToSecondsExact(m,0),'33/35');
 assert.equal(secondsToBeatExact(m,'33/35'),'0/1');
 assert.equal(beatToSecondsExact(m,'-3'),' -23/35'.trim());
 for(let i=-50;i<=50;i++){
  const b=i+'/7',s=beatToSecondsExact(m,b);
  close(beatToSeconds(m,i/7),evaluateRhythmValue(s));
  close(secondsToBeat(m,beatToSeconds(m,i/7)),i/7);
  assert.equal(secondsToBeatExact(m,s),String((i===0)?'0/1':i%7===0?i/7+'/1':b));
 }
});
test('step boundaries continuous, BPM right continuous; exact durations across changes',()=>{
 const m=createTempoMap({startSeconds:3,points:[{beat:-2,bpm:120,interpolation:'step'},{beat:2,bpm:60,interpolation:'step'},{beat:6,bpm:180,interpolation:'step'}]});
 assert.equal(beatToSecondsExact(m,2),'5/1');assert.equal(beatToSecondsExact(m,6),'9/1');
 assert.equal(beatToSecondsExact(m,9),'10/1');
 assert.equal(tempoAtBeatExact(m,'199/100'),'120/1');assert.equal(tempoAtBeatExact(m,2),'60/1');
 assert.equal(tempoAtBeat(m,6),180);
 assert.equal(beatSpanSecondsExact(m,-3,9),'15/2');
 assert.equal(beatSpanSecondsExact(m,9,-3),'-15/2');
 for(let i=-30;i<=100;i++){const x=i/10;close(secondsToBeat(m,beatToSeconds(m,x)),x);}
});
test('linear seconds-per-beat ramp integrates exactly; exact rational inverse when possible',()=>{
 const m=twoPoint(60,120,'linear-period');
 assert.equal(beatToSecondsExact(m,2),'7/4');
 assert.equal(beatToSecondsExact(m,4),'3/1');
 assert.equal(tempoAtBeatExact(m,2),'80/1');
 assert.equal(secondsToBeatExact(m,'7/4'),'2/1');
 assert.throws(()=>secondsToBeatExact(m,1));
 assert.equal(beatSpanSecondsExact(m,1,3),'3/2');
 const slow=twoPoint(120,60,'linear-period');
 assert.equal(beatToSecondsExact(slow,2),'5/4');
 assert.equal(secondsToBeatExact(slow,'5/4'),'2/1');
 for(const map of [m,slow])for(let i=0;i<=100;i++){
  const x=i/25,s=beatToSeconds(map,x);close(s,evaluateRhythmValue(beatToSecondsExact(map,i+'/25')));close(secondsToBeat(map,s),x);
 }
});
test('linear BPM differs from linear period, analytic integral and inverse',()=>{
 const m=twoPoint(60,120,'linear-bpm');
 close(beatToSeconds(m,4),4*Math.log(2));
 close(beatToSeconds(m,2),4*Math.log(1.5));close(tempoAtBeat(m,2),90);
 assert.equal(tempoAtBeatExact(m,2),'90/1');assert.equal(beatToSecondsExact(m,0),'0/1');
 assert.throws(()=>beatToSecondsExact(m,2));assert.throws(()=>beatToSecondsExact(m,5));assert.throws(()=>secondsToBeatExact(m,1));
 assert.equal(beatSpanSecondsExact(m,4,6),'1/1');assert.equal(beatSpanSecondsExact(m,-2,0),'2/1');
 assert.throws(()=>beatSpanSecondsExact(m,-1,5));assert.equal(beatSpanSecondsExact(m,2,2),'0/1');
 const slow=twoPoint(120,60,'linear-bpm');
 close(beatToSeconds(slow,4),4*Math.log(2));close(tempoAtBeat(slow,2),90);
 for(const map of [m,slow])for(let i=-20;i<=120;i++){const x=i/25;close(secondsToBeat(map,beatToSeconds(map,x)),x);}
 const constant=twoPoint(120,120,'linear-bpm');
 assert.equal(beatToSecondsExact(constant,4),'2/1');assert.equal(secondsToBeatExact(constant,1),'2/1');
});
test('mixed interpolation and independent Simpson quadrature',()=>{
 const m=createTempoMap({startSeconds:-1,points:[{beat:-2,bpm:90,interpolation:'step'},{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:4,bpm:140,interpolation:'linear-period'},{beat:10,bpm:70,interpolation:'step'}]});
 const integral=(x0,x1,f)=>{const n=10000,h=(x1-x0)/n;let sum=f(x0)+f(x1);for(let i=1;i<n;i++)sum+=(i%2?4:2)*f(x0+i*h);return sum*h/3;};
 close(beatToSeconds(m,4),1/3+integral(0,4,x=>60/(60+20*x)),1e-11);
 close(beatToSeconds(m,10)-beatToSeconds(m,4),integral(4,10,x=>60/140+(60/70-60/140)*(x-4)/6),1e-11);
 assert.equal(beatToSecondsExact(m,0),'1/3');assert.throws(()=>beatToSecondsExact(m,10));
 assert.equal(beatSpanSecondsExact(m,4,10),'27/7');
 let prev=-Infinity;
 for(let i=-100;i<=300;i++){const x=i/20,s=beatToSeconds(m,x);assert.ok(s>prev);prev=s;close(secondsToBeat(m,s),x,1e-9);}
});
test('near-flat and extreme positive ramps remain monotonic on representable test samples',()=>{
 for(const pair of [[60,'60000000001/1000000000'],['60000000001/1000000000',60],['1/1000',1000000],[1000000,'1/1000']]){
  for(const kind of ['linear-bpm','linear-period']){
   const m=twoPoint(...pair,kind);
   let prev=-Infinity;
   for(let i=0;i<=200;i++){const x=i/50,s=beatToSeconds(m,x);assert.ok(s>prev);prev=s;close(secondsToBeat(m,s),x,1e-7);}
  }
 }
});
test('large exact coordinates, numerical collapse, limits and invalid data',()=>{
 const m=createConstantTempoMap(120,{beat:'9007199254740993',seconds:'9007199254740993'});
 assert.equal(beatToSecondsExact(m,'9007199254740994'),'18014398509481987/2');
 assert.equal(secondsToBeatExact(m,'18014398509481987/2'),'9007199254740994/1');
 const collapse=createTempoMap({points:[{beat:'9007199254740992',bpm:120,interpolation:'step'},{beat:'9007199254740993',bpm:120,interpolation:'step'}]});
 assert.throws(()=>beatToSeconds(collapse,0));
 const timeCollapse=createTempoMap({startSeconds:'9007199254740992',points:[{beat:0,bpm:120,interpolation:'step'},{beat:1,bpm:120,interpolation:'step'}]});
 assert.throws(()=>beatToSeconds(timeCollapse,0));
 const ext=createConstantTempoMap(120,{seconds:'9007199254740992'});
 assert.throws(()=>beatToSeconds(ext,1));
 const huge=createConstantTempoMap('1000001');assert.equal(beatToSecondsExact(huge,1),'60/1000001');assert.throws(()=>beatToSeconds(huge,1));
 for(const bpm of [0,-1,.5,Infinity,'1/0',null])assert.throws(()=>createConstantTempoMap(bpm));
 for(const points of [[],Array(1),Array(MAX_TEMPO_POINTS+1).fill({beat:0,bpm:60,interpolation:'step'}),[{beat:0,bpm:60,interpolation:'linear-bpm'}],[{beat:0,bpm:60,interpolation:'unknown'}],[{beat:0,bpm:60,interpolation:'step'},{beat:0,bpm:80,interpolation:'step'}],[{beat:1,bpm:60,interpolation:'step'},{beat:0,bpm:80,interpolation:'step'}]])assert.throws(()=>createTempoMap({points}));
 assert.throws(()=>beatToSeconds(m,Infinity));assert.throws(()=>secondsToBeat(m,'1'));assert.throws(()=>beatToSecondsExact(m,.5));
});
test('immutable strict versioned maps and reference grid integration without events',()=>{
 const points=[{beat:0,bpm:120,interpolation:'step'},{beat:2,bpm:60,interpolation:'step'}],m=createTempoMap({points});
 points[0].bpm=5;assert.equal(m.points[0].bpm,'120/1');assert.ok(Object.isFrozen(m)&&Object.isFrozen(m.points)&&Object.isFrozen(m.points[0]));
 assert.equal(validateTempoMap(m),m);assert.deepEqual(deserializeTempoMap(serializeTempoMap(m)),m);
 assert.throws(()=>validateTempoMap({...m,format:'xen-tempo-map-v2'}));
 assert.throws(()=>validateTempoMap({...m,points:[{...m.points[0],beat:0}]}));
 assert.throws(()=>createTempoMap({points:[{beat:0,bpm:60,interpolation:'step',gain:1}]}));
 const grid=createReferenceGrid({period:4,levels:[equalReferenceLevel(4,4)]});
 const guides=referenceGuidesInRange(grid,0,4);
 assert.deepEqual(guides.map(g=>beatToSecondsExact(m,g.beat)),['0/1','1/2','1/1','2/1','3/1']);
 assert.deepEqual(guides.map(g=>g.beat),['0/1','1/1','2/1','3/1','4/1']);
});
