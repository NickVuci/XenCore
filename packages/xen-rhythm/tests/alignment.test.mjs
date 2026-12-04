import test from 'node:test';import assert from 'node:assert/strict';
import {commonRepetitionPeriod,intersectPeriodicPhases,cycleStartAlignment,guideCoincidenceFamilies,guideCoincidencesInRange,nearestGuideCoincidence,createReferenceGrid,equalReferenceLevel,createReferenceCollection,collectionGuidesInRange} from '../index.mjs';
const grid=(id,period,origin=0,levels=[])=>({id,grid:createReferenceGrid({period,origin,levels})});
const sel=(gridId,levelId='cycle')=>({gridId,levelId});
test('common rational repetition is independent of phase and order',()=>{
 assert.equal(commonRepetitionPeriod(['3/2','5/4']),'15/2');
 assert.equal(commonRepetitionPeriod(['2/3','4/9','10/21']),'20/3');
 assert.equal(commonRepetitionPeriod(['6/4']),'3/2');assert.equal(commonRepetitionPeriod([]),null);
 assert.equal(commonRepetitionPeriod([9999999967n,9999999973n]),(9999999967n*9999999973n)+'/1');
 for(const p of [0,-1,'1/0',.2])assert.throws(()=>commonRepetitionPeriod([p]));
 assert.throws(()=>commonRepetitionPeriod([2n**4096n]),/size limit/);
});
test('generalized CRT: signed origins, rational offsets, incompatibility and huge periods',()=>{
 const solve=(p,a,q,b)=>intersectPeriodicPhases([{period:p,origin:a},{period:q,origin:b}]);
 assert.deepEqual(solve(3,0,4,0),{phase:'0/1',period:'12/1'});
 assert.deepEqual(solve(3,-1,4,1),{phase:'5/1',period:'12/1'});
 assert.equal(solve(2,0,4,1),null);
 // In quarter-beat units, 19 = 1 + 3*6 = -1 + 4*5.
 const shifted=solve('3/2','1/4','5/4','-1/4');
 assert.deepEqual(shifted,{phase:'19/4',period:'15/2'});
 const units=Number(shifted.phase.split('/')[0]);
 assert.equal((units-1)%6,0);assert.equal((units+1)%5,0);
 assert.equal(solve(1,0,1,'1/100000000000000000000000000000'),null);
 assert.deepEqual(intersectPeriodicPhases([{period:7,origin:-1}]),{phase:'6/1',period:'7/1'});
 assert.equal(intersectPeriodicPhases([]),null);
 const p=10n**35n+1n,q=p+1n;
 assert.deepEqual(solve(p,1,q,1),{phase:'1/1',period:p*q+'/1'});
 assert.throws(()=>intersectPeriodicPhases([{period:1,origin:0,extra:1}]));
});
test('cycle-start alignment selects explicit independent grids',()=>{
 const c=createReferenceCollection([grid('A',3),grid('B',4),grid('C',2,1)]);
 assert.deepEqual(cycleStartAlignment(c,{gridIds:['B','A']}),{phase:'0/1',period:'12/1'});
 assert.equal(cycleStartAlignment(c),null);assert.equal(cycleStartAlignment(c,{gridIds:[]}),null);
 assert.throws(()=>cycleStartAlignment(c,{gridIds:['A','A']}));assert.throws(()=>cycleStartAlignment(c,{gridIds:['Z']}));
});
test('guide families retain qualified accents and local phase; cycle indices realized per coincidence',()=>{
 const c=createReferenceCollection([grid('A',3,0,[equalReferenceLevel(3,3,{accents:[0,1,2]})]),grid('B',4,1,[equalReferenceLevel(4,2)])]);
 const f=guideCoincidenceFamilies(c);assert.equal(f.period,'12/1');assert.deepEqual(f.families.map(x=>x.phase),['1/1','3/1','5/1','7/1','9/1','11/1']);
 const at=guideCoincidencesInRange(c,3,3)[0];assert.deepEqual(at,collectionGuidesInRange(c,3,3)[0]);
 assert.deepEqual(at.members.map(m=>[m.gridId,m.levelId,m.accent]),[['A','cycle',null],['A','pulse','0/1'],['B','pulse',null]]);
 assert.ok(Object.isFrozen(f)&&Object.isFrozen(f.families)&&Object.isFrozen(f.families[0].members)&&Object.isFrozen(at.members[0]));
 const cycles=guideCoincidenceFamilies(c,{selection:[sel('A'),sel('B')]});
 assert.deepEqual(cycles.families.map(x=>x.phase),['9/1']);
 assert.deepEqual(guideCoincidencesInRange(c,-5,2).map(x=>x.beat),['-5/1','-3/1','-1/1','1/1']);
 assert.equal(nearestGuideCoincidence(c,0).beat,'-1/1');assert.equal(nearestGuideCoincidence(c,0,{tie:'later'}).beat,'1/1');
 assert.equal(nearestGuideCoincidence(c,0,{direction:'previous'}).beat,'-1/1');assert.equal(nearestGuideCoincidence(c,0,{direction:'next'}).beat,'1/1');
});
test('empty, single-grid, incompatible and strict selectors',()=>{
 const c=createReferenceCollection([grid('A',2),grid('B',4,1),grid('C',3)]);
 assert.deepEqual(guideCoincidenceFamilies(c),{period:'12/1',families:[]});
 assert.equal(nearestGuideCoincidence(c,0),null);
 for(const selection of ['none',[]]){
  assert.deepEqual(guideCoincidenceFamilies(c,{selection}),{period:null,families:[]});
  assert.deepEqual(guideCoincidencesInRange(c,-1,1,{selection}),[]);
  assert.equal(nearestGuideCoincidence(c,0,{selection}),null);
 }
 assert.deepEqual(guideCoincidencesInRange(c,-4,4,{selection:[sel('A')]}),collectionGuidesInRange(c,-4,4,{selection:[sel('A')]}));
 assert.throws(()=>guideCoincidenceFamilies(c,{selection:[sel('Z')]}));
 assert.throws(()=>guideCoincidenceFamilies(c,{selection:[sel('A'),sel('A')]}));
 assert.throws(()=>guideCoincidencesInRange(c,1,0));assert.throws(()=>nearestGuideCoincidence(c,0,{tie:'bad'}));
});
test('bounded work, family count, range output, huge signed index and fractional separation',()=>{
 const c=createReferenceCollection([grid('A',3,0,[equalReferenceLevel(3,3)]),grid('B',4,0,[equalReferenceLevel(4,4)])]);
 assert.throws(()=>guideCoincidenceFamilies(c,{maxWork:2}),/work limit/);
 assert.throws(()=>guideCoincidenceFamilies(c,{maxFamilies:2}),/family limit/);
 assert.throws(()=>guideCoincidencesInRange(c,-1000000000,1000000000),/output limit/);
 assert.throws(()=>guideCoincidencesInRange(c,0,0,{maxMembers:3}),/output limit/);
 assert.throws(()=>guideCoincidencesInRange(c,0,2,{maxResults:2}),/output limit/);
 const huge=10n**50n, d=createReferenceCollection([grid('X','1/3','1/7'),grid('Y','2/3','1/7')]);
 const beat=(14n*huge+3n)+'/21',hit=nearestGuideCoincidence(d,beat);
 assert.equal(hit.beat,beat);assert.deepEqual(hit.members.map(m=>m.cycleIndex),[(2n*huge).toString(),huge.toString()]);
 assert.deepEqual(guideCoincidencesInRange(d,beat,beat),[hit]);
});
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a),lcm=(a,b)=>a/gcd(a,b)*b,mod=(a,b)=>((a%b)+b)%b;
const fraction=(n,d=4)=>{const g=gcd(n,d);return (n/g)+'/'+(d/g);};
test('independent exhaustive integer CRT oracle with signed fractional origins',()=>{
 for(let p=1;p<=8;p++)for(let q=1;q<=8;q++)for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
  const P=lcm(p,q);let found=null;
  for(let i=0;i<P;i++)if(mod(i-a,p)===0&&mod(i-b,q)===0){found=i;break;}
  const actual=intersectPeriodicPhases([{period:fraction(p),origin:fraction(a)},{period:fraction(q),origin:fraction(b)}]);
  assert.deepEqual(actual,found===null?null:{phase:fraction(found),period:fraction(P)});
 }
});
test('independent multi-grid phase-family and signed range oracle; no engine guide enumeration',()=>{
 const specs=[{id:'A',p:6,o:-1,steps:[2,4]},{id:'B',p:5,o:2,steps:[3,2]},{id:'C',p:8,o:-3,steps:[3,5]}];
 const c=createReferenceCollection(specs.map(s=>grid(s.id,fraction(s.p),fraction(s.o),[{id:'pulse',role:'pulse',steps:s.steps.map(x=>fraction(x))}])));
 const P=specs.reduce((a,s)=>lcm(a,s.p),1);
 for(const selection of ['all',[sel('A','pulse'),sel('B','pulse')],[sel('A'),sel('B'),sel('C','pulse')]]){
  const sources=specs.filter(s=>selection==='all'||selection.some(v=>v.gridId===s.id));
  const period=sources.reduce((a,s)=>lcm(a,s.p),1);
  const coincides=t=>sources.every(s=>{
   const phase=mod(t-s.o,s.p),levels=selection==='all'?['cycle','pulse']:selection.filter(v=>v.gridId===s.id).map(v=>v.levelId);
   return (levels.includes('cycle')&&phase===0)||(levels.includes('pulse')&&[0,s.steps[0]].includes(phase));
  });
  const phases=Array.from({length:period},(_,t)=>t).filter(coincides);
  const f=guideCoincidenceFamilies(c,{selection});
  assert.equal(f.period,fraction(period));assert.deepEqual(f.families.map(v=>v.phase),phases.map(t=>fraction(t)));
  const ticks=Array.from({length:4*P+1},(_,i)=>i-2*P).filter(coincides);
  for(let lo=-24;lo<=24;lo+=6)for(let hi=lo;hi<=32;hi+=8)assert.deepEqual(guideCoincidencesInRange(c,fraction(lo),fraction(hi),{selection}).map(v=>v.beat),ticks.filter(t=>t>=lo&&t<=hi).map(t=>fraction(t)));
  for(let t=-20;t<=20;t++)for(const direction of ['nearest','previous','next'])for(const tie of ['earlier','later']){
   const want=ticks.filter(v=>direction==='nearest'||(direction==='previous'?v<=t:v>=t)).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t)||(tie==='earlier'?a-b:b-a))[0];
   assert.equal(nearestGuideCoincidence(c,fraction(t),{selection,direction,tie})?.beat,want===undefined?undefined:fraction(want));
  }
 }
});

test('internal guides can coincide even when cycle starts never align',()=>{
 const c=createReferenceCollection([grid('A',2,0,[equalReferenceLevel(2,2)]),grid('B',4,1,[equalReferenceLevel(4,4)])]);
 assert.equal(cycleStartAlignment(c),null);
 const f=guideCoincidenceFamilies(c);
 assert.equal(f.period,'4/1');assert.deepEqual(f.families.map(v=>v.phase),['0/1','1/1','2/1','3/1']);
 assert.deepEqual(guideCoincidencesInRange(c,-2,2).map(v=>v.beat),['-2/1','-1/1','0/1','1/1','2/1']);
 assert.equal(nearestGuideCoincidence(c,'-1/2').beat,'-1/1');
 assert.equal(nearestGuideCoincidence(c,'-1/2',{tie:'later'}).beat,'0/1');
});
test('intermediate integer-size bounds and three-source rational congruence',()=>{
 const large=2n**3000n;
 assert.throws(()=>commonRepetitionPeriod([large,large+1n]),/size limit/);
 assert.throws(()=>intersectPeriodicPhases([{period:'1/'+large,origin:0},{period:'1/'+(large+1n),origin:0}]),/size limit/);
 const phases=[{period:'3/2',origin:'1/4'},{period:'5/4',origin:'-1/4'},{period:'7/3',origin:'1/12'}];
 // Independent enumeration in twelfth-beat units: periods 18,15,28; origins 3,-3,1.
 let hit=null;for(let x=0;x<1260;x++)if((x-3)%18===0&&(x+3)%15===0&&(x-1)%28===0){hit=x;break;}
 const expected=hit===null?null:{phase:fraction(hit,12),period:'105/1'};
 assert.deepEqual(intersectPeriodicPhases(phases),expected);
 assert.deepEqual(intersectPeriodicPhases([...phases].reverse()),expected);
});
