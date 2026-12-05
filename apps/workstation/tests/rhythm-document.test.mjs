import test from 'node:test';import assert from 'node:assert/strict';
import {createProject,createNote,createEvent,addEvent,createAnchoredProject,createBeatEvent,replaceEvent,shiftedEvent} from '../../../packages/xen-music/index.mjs';
import {createReferenceGrid,createConstantTempoMap,createTempoMap,createPulseReferenceCollection,withReferenceCollectionGrid,removeReferenceCollectionGrid,projectBeat} from '../../../packages/xen-rhythm/index.mjs';
import {DEFAULT_REFERENCE} from '../reference.mjs';
import {withCanonicalMusic,encodeRhythmDocument,decodeRhythmDocument,reconcileCanvasEdit,asReferenceCollection,prepareCanvasEdit,prepareCollectionMove,commitPreparedCanvasEdit} from '../rhythm-document.mjs';
import {createDocumentHistory} from '../document.mjs';
test('v3 grid and exact beat trajectory survive load, move and undo; legacy exports remain v1',()=>{
 const reference=DEFAULT_REFERENCE,legacy={music:createProject([createNote({id:'s',start:0,duration:.2,pitch:9000})]),reference};
 assert.equal(JSON.parse(encodeRhythmDocument(legacy)).format,'xen-workstation-v1');
 const e=createBeatEvent({anchor:'beats',id:'b',startBeat:'1/3',durationBeats:'2/3',amplitude:.1,pitchCurve:[{offsetBeats:'0/1',pitch:9000},{offsetBeats:'1/3',pitch:9100}]});
 const p=createAnchoredProject({tempoMap:createConstantTempoMap(120),events:[e]});
 const grid=createReferenceGrid({period:1}),doc=withCanonicalMusic(legacy,p,grid),loaded=decodeRhythmDocument(encodeRhythmDocument(doc));
 assert.deepEqual(loaded.anchored,p);assert.deepEqual(loaded.rhythm,grid);
 const h=createDocumentHistory(loaded),original=h.snapshot().value.music.events[0];
 h.commit(d=>reconcileCanvasEdit(d,replaceEvent(d.music,'b',shiftedEvent(original,{deltaSeconds:.5-original.start})),{snap:true,groupMove:true}),'Move event');
 assert.equal(h.snapshot().value.anchored.events[0].startBeat,'1/1');assert.deepEqual(h.snapshot().value.anchored.events[0].pitchCurve,e.pitchCurve);
 h.undo();assert.equal(h.snapshot().value.anchored.events[0].startBeat,'1/3');h.redo();assert.equal(h.snapshot().value.anchored.events[0].startBeat,'1/1');
});

test('new snapped beat curve retains rational boundaries rather than binary approximations',()=>{
 const reference=DEFAULT_REFERENCE,tempoMap=createConstantTempoMap(120);
 const grid=createReferenceGrid({period:1,levels:[{id:'pulse',role:'pulse',steps:['1/3','2/3']}]});
 const initial=withCanonicalMusic({music:createProject(),reference},createAnchoredProject({tempoMap}),grid);
 const start=1/6,end=.5,duration=end-start;
 const event=createEvent({id:'new',start,duration,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:9000},{offsetSeconds:duration/2,pitch:9300},{offsetSeconds:duration,pitch:9100}]});
 const edited=reconcileCanvasEdit(initial,addEvent(initial.music,event),{snap:true,newAnchor:'beats'});
 const e=edited.anchored.events[0];
 assert.equal(e.startBeat,'1/3');assert.equal(e.durationBeats,'2/3');assert.equal(e.pitchCurve.at(-1).offsetBeats,'2/3');
 assert.deepEqual(e.pitchCurve.map(p=>p.pitch),[9000,9300,9100]);
 assert.equal(initial.anchored.events.length,0);
});

test('v4 collection roundtrip, legacy v3 remains unchanged, atomic history and invalid migration',()=>{
 const legacy={music:createProject(),reference:DEFAULT_REFERENCE},p=createAnchoredProject({tempoMap:createConstantTempoMap(120)});
 const grid=createReferenceGrid({period:3}),v3=withCanonicalMusic(legacy,p,grid);
 const collection=withReferenceCollectionGrid(asReferenceCollection(grid),'B',createReferenceGrid({period:'5/2',origin:'-1/3'}));
 const h=createDocumentHistory(v3);h.commit(d=>withCanonicalMusic(d,p,collection),'Add grid');
 const doc=h.snapshot().value,json=encodeRhythmDocument(doc),raw=JSON.parse(json);
 assert.equal(raw.format,'xen-workstation-v4');assert.deepEqual(decodeRhythmDocument(json).rhythm,collection);
 assert.equal(encodeRhythmDocument(decodeRhythmDocument(json)),json);
 assert.throws(()=>decodeRhythmDocument(JSON.stringify({...raw,format:'xen-workstation-v3'})));
 assert.throws(()=>decodeRhythmDocument(JSON.stringify({...raw,rhythm:grid})));
 assert.throws(()=>decodeRhythmDocument(JSON.stringify({...raw,music:{...raw.music,tempoMap:null}})));
 h.undo();assert.equal(JSON.parse(encodeRhythmDocument(h.snapshot().value)).format,'xen-workstation-v3');
 h.redo();assert.equal(h.snapshot().value.rhythm,collection);
 const empty=removeReferenceCollectionGrid(removeReferenceCollectionGrid(collection,'main'),'B');
 h.commit(d=>withCanonicalMusic(d,p,empty),'Remove grids');assert.equal(decodeRhythmDocument(encodeRhythmDocument(h.snapshot().value)).rhythm.grids.length,0);
 h.undo();assert.equal(h.snapshot().value.rhythm,collection);
});
test('collection native group preview and commit use identical nonlinear geometry and pitch shift',()=>{
 const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:4,bpm:240,interpolation:'step'}]});
 const beat=(id,startBeat)=>createBeatEvent({id,anchor:'beats',startBeat,durationBeats:'2/3',amplitude:.1,pitchCurve:[{offsetBeats:0,pitch:9000},{offsetBeats:'2/3',pitch:9400}]});
 const p=createAnchoredProject({tempoMap:map,events:[beat('a','1/2'),beat('b','5/6')]});
 const c=createPulseReferenceCollection({period:2,streams:[{id:'A',count:2},{id:'B',count:3}]});
 const h=createDocumentHistory(withCanonicalMusic({music:createProject(),reference:DEFAULT_REFERENCE},p,c)),doc=h.snapshot().value;
 const plan=prepareCollectionMove(doc,['a','b'],{targetSeconds:projectBeat(map,'4/3').seconds,deltaCents:100,snap:true,selection:[{gridId:'B',levelId:'pulse'}]});
 assert.equal(plan.next.anchored.events[0].startBeat,'4/3');assert.equal(plan.next.anchored.events[1].startBeat,'5/3');
 assert.deepEqual(plan.next.anchored.events[0].pitchCurve.map(k=>k.pitch),[9100,9500]);assert.equal(plan.next.anchored.events[0].durationBeats,'2/3');
 h.commit(d=>commitPreparedCanvasEdit(d,plan),'Move group');assert.equal(h.snapshot().value.music,plan.next.music);
 assert.throws(()=>commitPreparedCanvasEdit(h.snapshot().value,plan),/Stale/);
 h.undo();assert.equal(h.snapshot().value,doc);
});
test('selected grid drawing uses exact captured guide and same realized preview',()=>{
 const tempoMap=createConstantTempoMap(120),c=createPulseReferenceCollection({period:1,streams:[{id:'A',count:3},{id:'B',count:5}]});
 const initial=withCanonicalMusic({music:createProject(),reference:DEFAULT_REFERENCE},createAnchoredProject({tempoMap}),c);
 const event=createEvent({id:'x',start:1/6,duration:1/6,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:9000},{offsetSeconds:1/6,pitch:9200}]});
 const plan=prepareCanvasEdit(initial,addEvent(initial.music,event),{snap:true,newAnchor:'beats',selection:[{gridId:'A',levelId:'pulse'}],guideBeats:new Map([[1/6,'1/3'],[1/3,'2/3']])});
 assert.equal(plan.next.anchored.events[0].startBeat,'1/3');assert.equal(plan.next.anchored.events[0].durationBeats,'1/3');
 assert.equal(commitPreparedCanvasEdit(initial,plan),plan.next);
});

test('v4 recovery is lossless and retains pending-slot protection',async()=>{
 const {createRecovery,RECOVERY_KEY}=await import('../recovery.mjs');
 const tempoMap=createConstantTempoMap(120),c=createPulseReferenceCollection({period:'3/2',origin:'-1/4',streams:[{id:'A',count:3},{id:'B',count:5,phase:'1/7'}]});
 const event=createBeatEvent({anchor:'beats',id:'b',startBeat:'1/3',durationBeats:'2/3',amplitude:.2,pitchCurve:[{offsetBeats:0,pitch:9000},{offsetBeats:'2/3',pitch:9300}]});
 const doc=createDocumentHistory(withCanonicalMusic({music:createProject(),reference:DEFAULT_REFERENCE},createAnchoredProject({tempoMap,events:[event]}),c)).snapshot().value;
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const options={storage,encode:encodeRhythmDocument,decode:decodeRhythmDocument,now:()=>42,setTimer:()=>1,clearTimer:()=>{}};
 const r=createRecovery(options);r.queue(doc,true);assert.equal(r.flush(),true);const original=data.get(RECOVERY_KEY);
 const next=createRecovery(options);assert.equal(next.hasPending(),true);next.queue(doc,false);assert.equal(next.flush(),false);assert.equal(data.get(RECOVERY_KEY),original);
 const saved=next.read();assert.equal(saved.dirty,true);assert.equal(encodeRhythmDocument(saved.value),encodeRhythmDocument(doc));
 assert.equal(next.resolve(),true);
});

test('left resize retains exact untouched release and curve under nonlinear tempo',async()=>{
 const {resizeFromLeft}=await import('../precision.mjs');
 const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:4,bpm:240,interpolation:'step'}]});
 const e=createBeatEvent({anchor:'beats',id:'curve',startBeat:'1/3',durationBeats:'5/7',amplitude:.1,pitchCurve:[{offsetBeats:0,pitch:9000},{offsetBeats:'5/7',pitch:9400}]});
 const collection=createPulseReferenceCollection({period:1,streams:[{id:'A',count:5},{id:'B',count:3}]});
 const doc=withCanonicalMusic({music:createProject(),reference:DEFAULT_REFERENCE},createAnchoredProject({tempoMap:map,events:[e]}),collection);
 const start=projectBeat(map,'1/5').seconds;
 const resized=resizeFromLeft(doc.music.events[0],start);
 const plan=prepareCanvasEdit(doc,replaceEvent(doc.music,'curve',resized),{snap:true,selection:[{gridId:'A',levelId:'pulse'}],guideBeats:new Map([[start,'1/5']]),resizeSide:'left'});
 const result=plan.next.anchored.events[0];
 assert.equal(result.startBeat,'1/5');assert.equal(result.durationBeats,'89/105');assert.equal(result.pitchCurve.at(-1).offsetBeats,'89/105');
 assert.deepEqual(result.pitchCurve.map(k=>k.pitch),[9000,9400]);
 assert.equal(commitPreparedCanvasEdit(doc,plan),plan.next);
});
