import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../xen-math/index.mjs';
import * as p from '../index.mjs';
import {createPitchContourProject,isPitchAnchoredContour} from '../../xen-music/index.mjs';

const near=(a,b,by=1e-3)=>assert.ok(Math.abs(a-b)<by,a+' is not '+b);
const tuningOf=(key,name)=>p.temperamentTunings(key).find(t=>t.id===name);
const refOf=doc=>doc.project.context.collection.references.find(r=>r.id==='tuning');
/** What an app does: change the tuning, then put the notes back on their places, as one step to undo. */
function song(key,name,count,down){
 const first=p.temperamentValues(key,tuningOf(key,name),count,down),plan=p.planRail(null,{rootHz:220,period:first.period,tuning:first,scale:null});
 const host=p.createPitchWorkstationSession(p.createPitchDocument({project:createPitchContourProject({context:plan.context})}));
 return {host,
  add(id,pitches){host.commit(host.prepare({kind:'draw',event:{anchor:'seconds',event:{id,start:0,duration:1,amplitude:.1,pitchCurve:pitches.map((pitch,i)=>({offsetSeconds:i*.25,pitch}))}}}),'Draw');},
  retune(tuning,to=key,n=count,d=down){
   const {value}=host.snapshot(),ids=value.project.events.map(p.nativeEventId),notes=p.placeNotes(value,refOf(value),ids),next=p.temperamentValues(to,tuning,n,d);
   const change=p.planRail(value.project.context,{rootHz:220,period:next.period,tuning:next,scale:null}),choices=p.affectedDependencies(value.project,change).map(a=>a.canRetain?{eventId:a.eventId,kind:'retain',mode:'preserve'}:{eventId:a.eventId,kind:'detach'});
   host.commit(host.prepareReference(change.context,p.dependencyOptions(value.project,change,choices)),'Tuning');
   host.commit(host.prepare(p.placeCommand(notes,refOf(host.snapshot().value))),'Tuning',{join:true});return notes.length;
  },
  pitches:()=>Object.fromEntries(host.snapshot().realized.events.map(e=>[e.id,e.pitchCurve.map(k=>k.pitch-m.hzToPitch(220))]))};
}

test('every temperament of the catalogue has tunings, and each is read back from its sizes alone',()=>{
 assert.equal(p.TEMPERAMENTS.length,m.TEMPERAMENT_CATALOG.length);assert.equal(new Set(p.TEMPERAMENTS.map(t=>t.key)).size,47);
 for(const {key} of p.TEMPERAMENTS){
  const all=p.temperamentTunings(key);assert.ok(all.some(t=>t.id==='cwe'),key);
  for(const t of all)assert.equal(p.identifyTuning(key,t.period,t.generator),t,key+' '+t.id);
  const count=p.usualCount(key),values=p.temperamentValues(key,all[0],count);assert.ok(count>=1&&values.down>=0&&values.down<count,key);
  for(const t of all){const v=p.temperamentValues(key,t,count),plan=p.planRail(null,{rootHz:220,period:v.period,tuning:v,scale:null}),read=p.readRail(plan.context).tuning;
   assert.equal(read.mappingKey,key);assert.equal(read.count,count);assert.equal(p.identifyTuning(key,read.period,read.generator).id,t.id,key+' '+t.id+' as saved');}
 }
});
test('the tunings of Miracle are the published ones',()=>{
 near(tuningOf('miracle11','cwe').cents,116.6469,1e-4);                         // Xen Wiki, by way of the Temperament Lab
 near(tuningOf('miracle11','minimax').cents,1200*Math.log2(18/5)/19,1e-4);      // George Secor, 1975: 19 secors are 18/5
 assert.deepEqual(p.temperamentTunings('miracle11').filter(t=>t.group==='equal').map(t=>t.divisions),[10,31,41,72]);
 near(tuningOf('miracle11','72-edo').cents,700/6,1e-9);assert.equal(p.scaleBelow('miracle11',21),7);assert.equal(p.usualCount('miracle11'),21);
});
test('pure tunings are exact: quarter-comma meantone is the fourth root of 5',()=>{
 const t=tuningOf('septimal','5/4');assert.ok(m.equalIntervalValues(m.parseExactInterval(t.generator),m.parseExactInterval('5^(1/4)')));
 near(p.tuningErrors('septimal',t).find(e=>e.ratio==='5/4').cents,0,1e-9);near(p.tuningErrors('septimal',t)[0].cents,-1200*Math.log2(81/80)/4,1e-9);
});
test('a stretched octave is a tuning like any other',()=>{
 const we=tuningOf('miracle11','we'),v=p.temperamentValues('miracle11',we,21),read=p.readRail(p.planRail(null,{rootHz:220,period:v.period,tuning:v,scale:null}).context).tuning;
 const [period,generator]=m.weilEuclideanTuning(m.catalogMapping('miracle11')).generatorsCents;near(p.centsOf(p.parsePeriod(read.period)),period,1e-4);near(p.centsOf(m.parseExactInterval(read.generator)),generator,1e-4);
});
test('a scale has both triads on its root as soon as they fit',()=>{
 for(const {key,primes} of p.TEMPERAMENTS){
  if(![2,3,5].every(x=>primes.includes(x)))continue;const map=m.catalogMapping(key),at=['3/2','5/4','6/5'].map(r=>Number(m.mapTemperamentInterval(map,m.parseExactInterval(r)).generatorCoordinates[1])),need=Math.max(0,...at)-Math.min(0,...at)+1;
  for(let n=need;n<need+4;n++){if(key==='miracle11'&&n!==need)continue;const down=p.scaleBelow(key,n);for(const x of at)assert.ok(x>=-down&&x<n-down,key+' '+n);}
 }
});

test('Blackjack goes from 72 to 31, 41, CWE and 10 and back, and every note is itself again',()=>{
 const s=song('miracle11','72-edo',21),start=[];
 for(let k=-7;k<14;k++){const c=k*700/6,pitch=m.hzToPitch(220)+c;s.add('n'+(k+7),[pitch]);start.push(c);}
 const before=s.pitches();
 for(const name of ['31-edo','41-edo','cwe','10-edo','we','minimax','72-edo']){
  const t=tuningOf('miracle11',name),g=t.cents;assert.equal(s.retune(t),21,name);
  start.forEach((_,i)=>near(s.pitches()['n'+i][0],(i-7)*g,2e-3));   // the place itself, never an octave off
 }
 for(const id in before)near(s.pitches()[id][0],before[id][0],1e-9);
 // In 10-EDO there were ten pitches, and still 21 notes.
 s.retune(tuningOf('miracle11','10-edo'));assert.equal(new Set(Object.values(s.pitches()).map(([c])=>Math.round(((c%1200)+1200)%1200)%1200)).size,10);
 assert.ok(s.host.snapshot().value.project.events.every(isPitchAnchoredContour));
 // It is saved like that, and opens like that.
 const text=p.encodePitchDocument(s.host.snapshot().value),again=p.decodePitchDocument(text);assert.equal(p.encodePitchDocument(again),text);
 assert.equal(p.readRail(again.project.context).tuning.count,21);assert.equal(p.hexTuning(refOf(again)).size,10);
 for(let i=0;i<8;i++)s.host.undo();near(s.pitches().n20[0],13*700/6,1e-9);
});
test('a note that goes over the octave line on the way stays where it is',()=>{
 // Twelve fifths are over seven octaves in 12-EDO at the most, and under them in 31 and 19.
 const free=song('septimal','31-edo',19,6);free.add('up',[m.hzToPitch(220)+12*(18*1200/31)-6*1200]);near(free.pitches().up[0],1161.290,.01);
 free.retune(tuningOf('septimal','12-edo'));near(free.pitches().up[0],1200,1e-6);free.retune(tuningOf('septimal','31-edo'));near(free.pitches().up[0],1161.290,.01);
 free.retune(p.ownTuning('septimal',702));near(free.pitches().up[0],12*702-7200,1e-3);
});
test('glides keep their shape on the scale, and what is off the tuning is left alone',()=>{
 const s=song('orwell11','31-edo',13),root=m.hzToPitch(220),g=tuningOf('orwell11','31-edo').cents;s.add('slide',[root,root+g,root+2*g]);s.add('off',[root+20]);
 assert.equal(s.retune(tuningOf('orwell11','53-edo')),1);const next=tuningOf('orwell11','53-edo').cents;[0,1,2].forEach(i=>near(s.pitches().slide[i],i*next,1e-3));near(s.pitches().off[0],20,1e-9);
});
test('pajara, whose period is half an octave, is retuned by the same steps',()=>{
 const s=song('pajara11','22-edo',6),g=tuningOf('pajara11','22-edo').cents;s.add('a',[m.hzToPitch(220)+600+2*g]);s.add('b',[m.hzToPitch(220)-600+g]);
 const cwe=tuningOf('pajara11','cwe');s.retune(cwe);near(s.pitches().a[0],600+2*cwe.cents,1e-3);near(s.pitches().b[0],-600+cwe.cents,1e-3);
});
test('places carry over between mappings of one temperament and not to another',()=>{
 const ref=(key,count)=>{const v=p.temperamentValues(key,p.temperamentTunings(key)[0],count);return p.planRail(null,{rootHz:220,period:v.period,tuning:v,scale:null}).context.collection.references[0];};
 assert.ok(p.sameTemperament(ref('meantone',12),ref('septimal',12)));assert.ok(p.sameTemperament(ref('miracle7',21),ref('miracle11',21)));assert.ok(!p.sameTemperament(ref('miracle11',21),ref('orwell11',21)));assert.ok(!p.sameTemperament(ref('huygens',19),ref('meanpop',19)));
});
test('your own generator is kept to a ten-thousandth of a cent',()=>{
 const t=p.ownTuning('miracle11',116.7);near(t.cents,116.7,1e-4);assert.equal(p.identifyTuning('miracle11',t.period,t.generator).id,'own');assert.throws(()=>p.ownTuning('pajara11',700),/between 0 and 600/);
});
test('a tied note of one pitch can go from seconds to beats and back',()=>{
 const s=song('miracle11','72-edo',21);s.add('n',[m.hzToPitch(220)]);s.retune(tuningOf('miracle11','31-edo'));const {host}=s;
 host.commit(host.prepare({kind:'tempo',tempoMap:p.planMetre({project:{tempoMap:null},rhythm:null},'4/4','2','120').command.tempoMap}),'Tempo');
 for(const anchor of ['beats','seconds']){host.commit(host.prepare({kind:'convert-time',ids:['n'],anchor}),'Convert');const e=host.snapshot().value.project.events[0];assert.equal(e.anchor,anchor);assert.ok(isPitchAnchoredContour(e));}
});
