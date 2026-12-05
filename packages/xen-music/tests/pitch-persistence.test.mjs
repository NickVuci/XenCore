import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../xen-math/index.mjs';
import {encodePitchContext,decodePitchContext,strictParseJSON,PitchPersistenceError} from '../index.mjs';
import {inspectPitchWorkstationEnvelope} from '../../../apps/workstation/pitch-envelope.mjs';
const v=(n,d=1n)=>m.normalizeIntervalValue(m.makeRationalExpr(m.BigRational.from(n,d)));
const k=m.intervalValueKey;
const ed=(n,d,p=2n)=>m.powerIntervalValue(v(p),m.BigRational.from(n,d));
const rootHz=240;
const tune=m.createTuningReference({id:'historical',rootHz:432,period:v(2n),members:[{id:'a',interval:v(1n),label:''},{id:'b',interval:v(3n,2n)},{id:'c',interval:v(3n,2n),label:'alias'}]});
const live=m.createTuningReference({id:'live',rootHz,period:v(3n),members:[{id:'low',interval:v(1n)},{id:'hi',interval:ed(7n,13n,3n)}]});
const intervals=m.createExactScale({id:'explicit',period:v(2n),members:[{id:'minus',interval:v(3n,4n)},{id:'higher',interval:v(3n)},{id:'base',interval:v(3n,2n)}]});
const historical=m.createScaleFromTuning('selected',tune,['c','b','a']);
const generator=m.createGeneratorScale({id:'chain',period:v(3n),generator:ed(4n,12n,3n),seed:ed(1n,12n,3n),start:-3n,count:9});
const subgroup=m.createTemperamentSubgroup([v(2n),v(3n),v(5n)]);
const mapping=m.createRegularTemperamentMapping(subgroup,[[1n,1n,0n],[0n,1n,4n]]);
const tuning=m.createTemperamentGeneratorTuning(mapping,[v(2n),m.powerIntervalValue(v(5n),m.BigRational.from(1n,4n))]);
const tempered=m.createScaleFromTemperament({id:'meantone',period:v(2n),tuning,members:[{id:'just',interval:v(5n,4n)},{id:'pyth',interval:v(81n,64n)},{id:'root',interval:v(1n)}]});
const finite=m.createExactScale({id:'finite',period:null,members:[{id:'below',interval:v(2n,3n)},{id:'above',interval:v(3n,2n)}]});
const refs=[
 m.createTuningPitchReference('t',live,v(5n,4n)),
 m.createScalePitchReference('i',m.transposeExactScale(intervals,v(3n,2n)),rootHz),
 m.createScalePitchReference('h',historical,rootHz),
 m.createScalePitchReference('g',m.createExactScaleMode(m.transposeExactScale(generator,v(5n,4n)),generator.degrees[1].id),rootHz),
 m.createScalePitchReference('m',tempered,rootHz),
 m.createScalePitchReference('f',m.createExactScaleMode(finite,'above'),rootHz)
];
const context=m.createPitchIdentityContext([{id:'root',hz:rootHz},{id:'other',hz:rootHz}],m.createPitchReferenceCollection(refs),refs.map(r=>({referenceId:r.id,rootId:r.id==='f'?'other':'root'})).reverse());
const text=encodePitchContext(context);
const wire=()=>JSON.parse(text);
const clone=x=>JSON.parse(JSON.stringify(x));
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b);
test('all five source families round trip with exact full provenance, stable roots and deterministic bytes',()=>{
 const restored=decodePitchContext(text);
 assert.equal(encodePitchContext(restored),text);
 assert.deepEqual(restored.collection,context.collection);
 assert.deepEqual(restored.roots,context.roots);
 assert.equal(restored.roots[0].hz,restored.roots[1].hz);
 assert.notEqual(restored.roots[0].id,restored.roots[1].id);
 assert.equal(restored.collection.references[2].source.scale.degrees[0].provenance[0].tuning.rootHz,432);
 assert.ok(Object.isFrozen(restored.collection.references[3].source.scale));
 assert.equal(encodePitchContext(null),'null');assert.equal(decodePitchContext('null'),null);
 assert.equal(encodePitchContext(decodePitchContext(new TextEncoder().encode(text))),text);
});
test('independent exact and numeric qualified-position oracles preserve aliases and signed positions',()=>{
 const c=decodePitchContext(text),resolve=(ref,member,periodIndex=0n)=>m.resolveMusicalPitch(c,m.degreePitchIdentity({referenceId:ref,memberId:member,periodIndex}));
 const lo=resolve('t','low',-1n);assert.equal(k(lo.interval),k(v(5n,12n)));near(lo.hz,100);
 const hi=resolve('t','hi',1n);near(hi.hz,rootHz*1.25*3**(1+7/13));
 const a=resolve('m','just'),b=resolve('m','pyth');assert.equal(k(a.interval),k(v(5n,4n)));assert.equal(k(a.interval),k(b.interval));near(a.hz,300);
 const h=resolve('h','c');near(h.hz,360);assert.equal(resolve('h','b').hz,h.hz);
 assert.throws(()=>resolve('f','below',-1n));
 const f=resolve('f','below');near(f.hz,160);assert.equal(f.rootId,'other');
 // Generator-mode nominal occurrences stay distinct even with duplicate residues.
 const g=c.collection.references[3];assert.equal(g.members.length,9);assert.equal(new Set(g.members.map(x=>x.id)).size,9);
 for(const d of g.source.scale.degrees)for(const p of d.provenance){
  assert.equal(k(p.source),k(ed(1n+4n*p.exponent,12n,3n)));
 }
});
test('strict tokenizer rejects duplicate escaped keys, prohibited keys, nonfinite numbers and invalid unicode',()=>{
 for(const s of ['{"a":1,"a":2}','{"a":1,"\\u0061":2}','{"__proto__":{}}','{"\\u0063onstructor":1}','{"prototype":2}','1e999','1e-999','-1e-999','[01]','[1,]','{"x":1,}','true false','"\\ud800"','"\u0000"','['.repeat(66)+'0'+']'.repeat(66)]){
  assert.throws(()=>strictParseJSON(s),PitchPersistenceError,s);
 }
 assert.throws(()=>strictParseJSON(Uint8Array.of(0xc0,0xaf)),PitchPersistenceError);
 assert.throws(()=>strictParseJSON(Uint8Array.of(0xef,0xbb,0xbf,0x7b,0x7d)),PitchPersistenceError);
 assert.equal(strictParseJSON('-0'),0);
 assert.equal(strictParseJSON('5e-324'),Number.MIN_VALUE);
 assert.equal(strictParseJSON('"\\ud83d\\ude00"'),'😀');
 assert.deepEqual(Array.from(strictParseJSON('[1,2,3]')),[1,2,3]);
});
test('context rejects malformed canonical keys, unsupported sources, invalid references and aggregate inventory excess',()=>{
 const mutations=[
  w=>w.format='xen-pitch-context-v2',w=>w.roots.push(w.roots[0]),w=>w.roots[0].hz=0,w=>w.references[0].rootId='missing',
  w=>w.references.push(w.references[0]),w=>w.references[0].source.members[0].interval='4:1/1',
  w=>w.references[0].source.members[0].interval='2:2/2',w=>w.references[0].source.members[0].interval='2:0/1',
  w=>w.references[0].source.members[0].interval='3:1/1;2:1/1',w=>w.references[0].source.origin='2:1/0',
  w=>w.references[0].source.cachedPitch=440,w=>w.references[3].source.recipe.start='-0',
  w=>w.references[3].source.modeRootDegreeId='missing',w=>w.references[4].source.recipe.mapping[0][0]='1'.repeat(1000),
  w=>w.references[4].source.recipe.generators=[],w=>w.references[2].source.recipe.memberIds=['missing'],
  w=>w.references[0].source.members.push(w.references[0].source.members[0]),
  w=>{w.references[0].source.period=null;w.references[0].source.members[0].interval='2:1/1';w.references[0].source.members[1].interval='2:1/1';w.references[0].source.extra=true;}
 ];
 for(const mutate of mutations){const w=wire();mutate(w);assert.throws(()=>decodePitchContext(JSON.stringify(w)),PitchPersistenceError);}
 assert.equal(encodePitchContext(context),text);
});
function envelope(){
 return {format:'xen-workstation-v5',pitchContext:wire(),music:{format:'xen-music-v3',tempoMap:{format:'xen-tempo-map-v1',startSeconds:'0/1',points:[{beat:'0/1',bpm:'60/1',interpolation:'linear-bpm'},{beat:'2/1',bpm:'120/1',interpolation:'step'}]},events:[
 {id:'glide',time:{kind:'beats',startBeat:'0/1',durationBeats:'2/1'},amplitude:.2,pitch:{kind:'anchored',anchor:{kind:'degree',referenceId:'t',memberId:'low',periodIndex:'-1'},knotIndex:1,displacementCents:12.5,knots:[{offsetBeats:'0/1',cents:-300},{offsetBeats:'1/1',cents:0}]}},
 {id:'free',time:{kind:'seconds',start:2,duration:1},amplitude:.2,pitch:{kind:'absolute',knots:[{offsetSeconds:0,pitch:10000}]}},
 {id:'symbolic',time:{kind:'seconds',start:3,duration:1},amplitude:.2,pitch:{kind:'anchored',anchor:{kind:'interval',rootId:'other',interval:'2:-1/1;3:1/1'},knotIndex:0,displacementCents:0,knots:[{offsetSeconds:0,cents:0}]}}]},
 rhythm:{format:'xen-rhythm-collection-v1',grids:[{id:'main',grid:{format:'xen-rhythm-reference-v1',period:'2/1',origin:'0/1',levels:[{id:'pulse',role:'pulse',parentId:null,steps:['1/1','1/1'],accents:null}]}}]},
 reference:{rootHz:220,periodCents:701.955,showGuides:true,snapEnabled:false}};
}
test('v5 envelope is strict wire inspection, not a playable or migrated document',()=>{
 const e=envelope(),r=inspectPitchWorkstationEnvelope(JSON.stringify(e));
 assert.equal(r.nativeValidationPending,true);assert.ok(Object.isFrozen(r.wire.music.events[0].pitch.knots[0]));
 assert.equal(encodePitchContext(r.context),text);assert.equal(r.wire.reference.periodCents,701.955);
 assert.equal(r.wire.music.events[0].pitch.anchor.periodIndex,'-1');
 const a=envelope();a.pitchContext=null;a.music.events=[a.music.events[1]];a.music.tempoMap=null;a.rhythm=null;
 assert.equal(inspectPitchWorkstationEnvelope(JSON.stringify(a)).context,null);
 for(const mutate of [x=>x.format='xen-workstation-v4',x=>x.music.format='xen-music-v2',x=>x.music.events[0].pitch.anchor.memberId='missing',
 x=>x.music.events[0].pitch.anchor.periodIndex='-0',x=>x.music.events[0].pitch.knotIndex=0,x=>x.music.events[0].pitch.knots[0].anchor={kind:'degree'},
 x=>x.music.events[0].pitch.knots[0].offsetBeats='2/2',x=>x.music.events[0].time.startBeat='1/'+ '9'.repeat(2000),
 x=>x.music.events[2].pitch.anchor.interval='4:1/1',x=>x.music.tempoMap=null,x=>x.rhythm.grids[0].grid.levels[0].steps[0]='1/0',
 x=>x.music.events.push(x.music.events[0]),x=>x.music.events[1].pitch.anchor={},x=>x.reference.snapEnabled='false',x=>x.history=[]]){
  const bad=clone(e);mutate(bad);assert.throws(()=>inspectPitchWorkstationEnvelope(JSON.stringify(bad)),PitchPersistenceError);
 }
});
test('seeded reference permutations and recipe round trips are deterministic',()=>{
 let seed=0x19ed0;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 for(let i=0;i<40;i++){
  const n=7+rnd()%25,g=1+rnd()%n,start=BigInt(Number(rnd()%13)-6),count=1+rnd()%20;
  const s=m.createGeneratorScale({id:'s',period:v(3n),generator:ed(BigInt(g),BigInt(n),3n),start,count});
  const mode=m.createExactScaleMode(s,s.degrees[rnd()%s.degrees.length].id);
  const c=m.createPitchIdentityContext([{id:'r',hz:220}],m.createPitchReferenceCollection([m.createScalePitchReference('s',mode,220)]),[{referenceId:'s',rootId:'r'}]);
  const out=encodePitchContext(c),decoded=decodePitchContext(out);assert.equal(encodePitchContext(decoded),out);
  const got=decoded.collection.references[0].source.scale.scale;
  const residues=Array.from(new Set(Array.from({length:count},(_,j)=>((g*(Number(start)+j)%n)+n)%n))).sort((a,b)=>a-b);
  assert.deepEqual(got.degrees.map(d=>k(d.interval)),residues.map(r=>k(ed(BigInt(r),BigInt(n),3n))));
 }
});

test('recovery wrapper parser is independently bounded and rejects duplicate metadata',async()=>{
 const {strictParseRecoveryJSON}=await import('../strict-json.mjs');
 assert.throws(()=>strictParseRecoveryJSON('{"generation":1,"\\u0067eneration":2}'),PitchPersistenceError);
 assert.throws(()=>strictParseRecoveryJSON('['.repeat(10)+'0'+']'.repeat(10)),PitchPersistenceError);
 assert.throws(()=>strictParseRecoveryJSON(JSON.stringify(Array(129).fill(0))),PitchPersistenceError);
 const doc=JSON.stringify({format:'xen-workstation-v5',text:'a'.repeat(1024)});
 const wrapper=JSON.stringify({current:{document:doc},previous:{document:doc}});
 assert.equal(strictParseRecoveryJSON(wrapper).previous.document,doc);
});

// The strict recovery wrapper shares document parsing semantics; only its wrapper limits differ.
