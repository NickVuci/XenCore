import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../xen-math/index.mjs';
import * as p from '../index.mjs';
import {createPitchContourProject} from '../../xen-music/index.mjs';
const near=(a,b,by=1e-6)=>assert.ok(Math.abs(a-b)<by,a+' is not '+b);
const cents=text=>{const [n,d]=text.split('/');return 1200*(Math.log2(Number(n))-Math.log2(Number(d)));};
const made=text=>p.temperamentFromCommas(text);

test('the commas of every temperament in the catalogue make that temperament',()=>{
 for(const t of m.TEMPERAMENT_CATALOG)assert.deepEqual({...made(t.commas.join(' '))},{kind:'temperament',key:t.key});
 assert.equal(made('126/125, 81/80').key,'septimal');assert.equal(made('80:81').key,'meantone');
});
test('too few commas say how many more, and too many which equal division is left',()=>{
 const more=made('225/224');assert.equal(more.kind,'more');assert.equal(more.missing,1);assert.ok(more.commas.length);
 for(const c of more.commas)assert.equal(made('225/224 '+c).kind,'temperament',c);
 assert.equal(made('385/384').missing,2);assert.deepEqual({...made('81/80 128/125')},{kind:'equal',divisions:12});
 for(const [text,says] of [['x',/such as 81\/80/],['',/write a comma/],['1/1',/not a comma/],['4/3',/too wide/],['2/1',/too wide/],['289/288',/above 13/],['81/80 128/125 25/24',/octave/]])assert.throws(()=>made(text),says,text);
});
test('two equal divisions make what they have in common',()=>{
 assert.equal(p.temperamentFromEqual(12,19),'meantone');assert.equal(p.temperamentFromEqual(12,19,7),'septimal');assert.equal(p.temperamentFromEqual(31,41,11),'miracle11');assert.equal(p.temperamentFromEqual(22,31,11),'orwell11');
 assert.throws(()=>p.temperamentFromEqual(12,24),/the same/);assert.throws(()=>p.temperamentFromEqual(0,24),/whole/);assert.throws(()=>p.temperamentFromEqual(12,19,6),/prime limit/);
});
test('a temperament of one’s own is a full one: tunings, scales, chords, places and its file',()=>{
 for(const text of ['78732/78125','25/24','2048/2025 245/243','65/64 81/80']){
  const {key}=made(text),t=p.findTemperament(key),map=m.createMapping(m.createPrimeBasis(t.primes.map(BigInt)),key.split(':')[2].split('/').map(r=>r.split(',').map(BigInt)));assert.ok(t.own);
  for(const c of [...text.split(' '),...t.commas])assert.ok(m.isTemperedComma(map,m.parseExactInterval(c)),c);
  const [a,b]=t.name.split(' & ').map(Number),vals=[a,b].map(n=>m.patentVal(BigInt(n),m.createPrimeBasis(t.primes.map(BigInt))));assert.ok(m.mappingsEquivalent(m.joinVals(vals),map),t.name);
  const all=p.temperamentTunings(key),count=p.usualCount(key),v=p.temperamentValues(key,all[0],count),{context}=p.planRail(null,{rootHz:220,period:v.period,tuning:v,scale:null}),read=p.readRail(context).tuning;
  assert.equal(read.mappingKey,key);assert.equal(read.label,t.name+' · '+count*t.periods);assert.equal(p.identifyTuning(key,read.period,read.generator).id,'cwe');
  const saved=p.encodePitchDocument(p.createPitchDocument({project:createPitchContourProject({context})})),again=p.decodePitchDocument(saved);assert.equal(p.encodePitchDocument(again),saved);assert.equal(p.readRail(again.project.context).tuning.mappingKey,key);
  if(t.periods===1)assert.ok(p.chordCatalogue(context.collection.references[0]).chords.length);
 }
 for(const key of ['own:','own:2.3.5:1,0/0,1','own:2.4.5:1,0,0/0,1,4','own:2.3.5:0,1,0/0,1,4','own:2.3.5:1,0,0/1,1,4'])assert.equal(p.findTemperament(key),null,key);
});

test('a comma pump moves by intervals that make the comma, and closes where the comma is nothing',()=>{
 for(const t of p.TEMPERAMENTS)for(const comma of t.commas){
  const pump=p.commaPump(t.key,comma);assert.ok(pump,t.key+' '+comma);const [first,last]=[pump.steps[0],pump.steps.at(-1)];near(pump.cents,cents(comma)%1200);near(Math.abs(pump.drift),pump.cents);
  let root=0;for(const {move,root:at} of pump.steps.slice(1)){root+=cents(move);near(Math.abs(((root-cents(at)+600)%1200+1200)%1200-600),0);}
  assert.equal(last.chord,first.chord);last.notes.forEach((n,i)=>{const from=first.notes[i];assert.equal(n.place,from.place);assert.equal(n.periods,from.periods);near(n.just-from.just,pump.drift);});
  // Each chord holds a note of the one before, in tune.
  pump.steps.slice(1).forEach((s,i)=>assert.ok(s.notes.some(n=>pump.steps[i].notes.some(x=>x.ratio===n.ratio)),t.key+' '+comma+' '+s.root));
  for(const s of pump.steps)assert.equal(new Set(s.notes.map(n=>n.just.toFixed(3))).size,s.notes.length);
 }
});
test('the number of root moves is the one that the Miracle project found by another search',()=>{
 // research/miracle-comma-pumps, "Fewest root motions", and its check case of four for 81/80.
 for(const [key,comma,moves] of [['miracle11','225/224',3],['miracle11','243/242',3],['miracle11','385/384',3],['miracle11','441/440',3],['miracle11','540/539',3],['miracle7','1029/1024',4],['miracle7','2401/2400',4],['miracle11','3025/3024',4],['meantone','81/80',4]])assert.equal(p.commaPump(key,comma).steps.length-1,moves,comma);
 // I vi ii V I, which falls by 81/80.
 assert.deepEqual(p.commaPump('meantone','81/80').steps.map(s=>s.root+' '+s.chord),['1/1 4:5:6','5/3 10:12:15','10/9 10:12:15','40/27 4:5:6','80/81 4:5:6']);near(p.commaPump('meantone','81/80').drift,-cents('81/80'));
 assert.throws(()=>p.commaPump('meantone','128/125'),/not tempered out/);
});
test('rounds of a pump drift on when they are just and repeat when they are tempered',()=>{
 const pump=p.commaPump('meantone','81/80'),just=p.pumpNotes(pump,{rounds:3}),tempered=p.pumpNotes(pump,{rounds:3,tuning:{period:1200,generator:696.5784}}),at=(list,onset)=>list.filter(n=>n.onset===onset).map(n=>n.cents);
 assert.equal(Math.max(...just.map(n=>n.onset)),12);at(just,0).forEach((c,i)=>{near(at(just,4)[i],c+pump.drift);near(at(just,12)[i],c+3*pump.drift);near(at(tempered,12)[i],at(tempered,0)[i]);});near(at(just,8)[2],at(just,4)[2]+pump.drift);
});
test('a progression is put in as one edit',()=>{
 const host=p.createPitchWorkstationSession(p.createPitchDocument({project:createPitchContourProject({context:p.planRail(null,{rootHz:220,period:'2/1',tuning:{family:'equal',divisions:12},scale:null}).context})}));
 const events=[0,386,702].map((c,i)=>({anchor:'seconds',event:{id:'n'+i,start:0,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:m.hzToPitch(220)+c}]}}));
 host.commit(host.prepare({kind:'insert',events}),'Pump');near(host.snapshot().realized.events[1].pitchCurve[0].pitch,m.hzToPitch(220)+386);host.undo();assert.equal(host.snapshot().realized.events.length,0);
 assert.throws(()=>host.prepare({kind:'insert',events:[events[0],events[0]]}));
});
