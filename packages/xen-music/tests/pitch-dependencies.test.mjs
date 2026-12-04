import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../xen-math/index.mjs';
import {createTempoMap} from '../../xen-rhythm/index.mjs';
import {createBeatEvent,createSecondsEvent,createPitchContourProject,bindPitchContour,realizeNativePitchContour,
 realizePitchContourProject,toPitchContourAudioEvents,pitchAt,beatPitchAt,withPitchContourTempo,translatePitchContourProject,
 pitchDependencyIndex,createPitchDependencyHistory,isPitchAnchoredContour} from '../index.mjs';
const ratio=(n,d=1n)=>m.normalizeIntervalValue(m.makeRationalExpr(m.BigRational.from(n,d)));
const cents=hz=>1200*Math.log2(hz);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`);
const ref=(hz,a=ratio(5n,4n),b=ratio(3n,2n),members=['a','b'],period=ratio(2n))=>m.createTuningPitchReference('ref',
 m.createTuningReference({id:'t',rootHz:hz,period,members:members.map(id=>({id,interval:id==='a'?a:b}))}));
const ctx=(hz,reference,rootId='root',extra=[])=>m.createPitchIdentityContext([{id:rootId,hz},...extra],
 m.createPitchReferenceCollection(reference?[reference]:[]),reference?[{referenceId:'ref',rootId}]:[]);
const degree=(memberId,periodIndex=0n)=>m.degreePitchIdentity({referenceId:'ref',memberId,periodIndex});
const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:2,bpm:120,interpolation:'step'}]});
const beat=createBeatEvent({anchor:'beats',id:'beat',startBeat:0,durationBeats:2,amplitude:.2,pitchCurve:[{offsetBeats:0,pitch:cents(220)},{offsetBeats:1,pitch:cents(220)+600},{offsetBeats:'3/2',pitch:cents(220)+900}]});
const seconds=(id,hz=330)=>createSecondsEvent({id,start:1.5,duration:.5,amplitude:.2,pitchCurve:[{offsetSeconds:0,pitch:cents(hz)},{offsetSeconds:.25,pitch:cents(hz)-70}]});
function fixture(){
 const c=ctx(220,ref(220)),a=bindPitchContour(beat,c,degree('a'),{mode:'align'}),b=bindPitchContour(seconds('degree-b'),c,degree('b'),{mode:'align'}),
 i=bindPitchContour(seconds('interval'),c,m.intervalPitchIdentity('root',ratio(7n,4n)),{mode:'align'}),s=seconds('absolute');
 return createPitchContourProject({context:c,tempoMap:map,events:[a,b,i,s]});
}
test('dependency index preserves nominal aliases, root IDs, signed positions and absolute independence',()=>{
 const p=fixture(),d=pitchDependencyIndex(p);
 assert.deepEqual(d.roots,[{key:'root',eventIds:['beat','degree-b','interval']}]);
 assert.deepEqual(d.references,[{key:'ref',eventIds:['beat','degree-b']}]);
 assert.deepEqual(d.positions.map(x=>x.key),['ref:a:0','ref:b:0']);
 assert.ok(Object.isFrozen(d.events[0])&&Object.isFrozen(d.roots[0].eventIds));
 const sameHz=ctx(220,ref(220),'root',[{id:'other',hz:220}]);
 const a=bindPitchContour(seconds('other'),sameHz,m.intervalPitchIdentity('other',ratio(5n,4n)),{mode:'align'});
 const q=createPitchContourProject({context:sameHz,tempoMap:map,events:[p.events[0],a]});
 assert.deepEqual(pitchDependencyIndex(q).roots.map(x=>x.key),['root','other']);
});
test('explicit continuity through exact acoustic collapse and separation; dense independent pitch/time oracle',()=>{
 const p=fixture(),h=createPitchDependencyHistory(p),collapsed=ctx(240,ref(240,ratio(4n,3n),ratio(4n,3n)));
 assert.throws(()=>h.plan(collapsed),/continuity/);
 const plan=h.plan(collapsed,{retainReferenceIds:['ref']});
 assert.equal(h.snapshot().value,p);assert.equal(plan.project.events[0],p.events[0]);
 assert.equal(plan.project.events[1].pitchAnchor.position.memberId,'b');
 const [a,b,i]=plan.dependencies.events;
 assert.equal(a.intervalKey,b.intervalKey);assert.equal(a.anchorPitch,b.anchorPitch);assert.notEqual(a.positionKey,b.positionKey);
 near(i.anchorPitch,cents(240*7/4));
 assert.equal(plan.project.events[3],p.events[3]);assert.equal(h.commit(plan),true);
 const realized=realizePitchContourProject(h.snapshot().value,{maxErrorCents:.025}).events[0];
 for(let i=0;i<=2000;i++){const t=2*Math.log(2)*i/2000,b=2*Math.expm1(t/2);near(pitchAt(realized,Math.min(t,realized.duration)),cents(320)+600*Math.min(b,1.5),.025001);}
 const split=ctx(240,ref(240,ratio(5n,4n),ratio(3n,2n))),next=h.plan(split,{retainReferenceIds:['ref']});
 assert.equal(next.project.events[0].offsets,p.events[0].offsets);
 assert.equal(next.project.events[1].offsets,p.events[1].offsets);
 near(next.dependencies.events[0].anchorPitch,cents(300));near(next.dependencies.events[1].anchorPitch,cents(360));
 assert.equal(h.commit(next),true);assert.equal(h.undo(),true);assert.equal(h.snapshot().value,plan.project);
 assert.equal(h.undo(),true);assert.equal(h.snapshot().value,p);assert.equal(h.redo(),true);assert.equal(h.snapshot().value,plan.project);
});
test('reference/member/root removal policies and explicit reassignment preserve or follow',()=>{
 const p=fixture(),h=createPitchDependencyHistory(p),removed=ctx(220,null);
 assert.throws(()=>h.plan(removed),/removal/);
 const onlyA=ctx(220,ref(220,ratio(5n,4n),ratio(3n,2n),['a']));
 assert.throws(()=>h.plan(onlyA,{retainReferenceIds:['ref']}),/removed/);
 const plan=h.plan(removed,{actions:[{eventId:'beat',kind:'detach'},{eventId:'degree-b',kind:'reassign',identity:m.intervalPitchIdentity('root',ratio(7n,4n)),mode:'preserve'}]});
 assert.equal(isPitchAnchoredContour(plan.project.events[0]),false);
 assert.equal(plan.project.events[1].offsets,p.events[1].offsets);
 const before=realizeNativePitchContour(p.events[1],p.context).event,after=realizeNativePitchContour(plan.project.events[1],removed).event;
 for(let i=0;i<before.pitchCurve.length;i++)near(before.pitchCurve[i].pitch,after.pitchCurve[i].pitch);
 assert.equal(plan.dependencies.references.length,0);assert.equal(plan.dependencies.roots[0].eventIds.length,2);
 const rebound=ctx(220,ref(220),'new');
 assert.throws(()=>h.plan(rebound,{retainReferenceIds:['ref']}));
 const actions=[{eventId:'beat',kind:'reassign',identity:degree('b'),mode:'follow'},{eventId:'degree-b',kind:'detach'},{eventId:'interval',kind:'reassign',identity:m.intervalPitchIdentity('new',ratio(7n,4n)),mode:'follow'}];
 const q=h.plan(rebound,{actions});near(q.dependencies.events[0].anchorPitch,cents(330));
 assert.equal(q.project.events[0].offsets,p.events[0].offsets);
 const all=h.plan(null,{actions:p.events.slice(0,3).map(e=>({eventId:e.id,kind:'detach'}))});
 assert.equal(all.dependencies.events.length,0);assert.equal(all.project.context,null);
 assert.deepEqual(toPitchContourAudioEvents(all.project),toPitchContourAudioEvents(p));
});
test('atomic rejection, forged/cross-session plans, consumed no-op, revision and ABA after undo/redo',()=>{
 const p=fixture(),h=createPitchDependencyHistory(p),other=createPitchDependencyHistory(p),c=ctx(240,ref(240)),opts={retainReferenceIds:['ref']};
 const s=h.snapshot(),plan=h.plan(c,opts);
 assert.throws(()=>other.commit(plan));assert.throws(()=>h.commit({...plan}));assert.throws(()=>h.plan(ctx(15000,ref(15000)),opts));
 assert.throws(()=>h.plan(c,{...opts,actions:[{eventId:'absolute',kind:'detach'}]}));
 assert.throws(()=>h.plan(c,{...opts,actions:[{eventId:'beat',kind:'detach'},{eventId:'beat',kind:'detach'}]}));
 assert.throws(()=>h.plan(c,{...opts,actions:[{eventId:'beat',kind:'reassign',identity:degree('missing'),mode:'follow'}]}));
 assert.equal(h.snapshot().version,s.version);assert.equal(h.snapshot().value,p);
 assert.throws(()=>h.edit(()=>plan.project));
 const noop=h.plan(p.context);assert.equal(h.commit(noop),false);assert.throws(()=>h.commit(noop));
 assert.equal(h.edit(v=>translatePitchContourProject(v,['absolute'],10)),true);assert.equal(h.undo(),true);
 assert.equal(h.snapshot().value,p);assert.throws(()=>h.commit(plan),/stale/);
 const plan2=h.plan(c,opts);assert.equal(h.redo(),true);assert.throws(()=>h.commit(plan2),/stale/);
 const plan3=h.plan(c,opts);assert.equal(h.commit(plan3),true);assert.throws(()=>h.commit(plan3));
 const plan4=h.plan(p.context,opts);
 assert.equal(h.edit(v=>withPitchContourTempo(v,createTempoMap({points:[{beat:0,bpm:90,interpolation:'step'}]}))),true);
 assert.throws(()=>h.commit(plan4));assert.equal(h.snapshot().value.events[0].offsets,p.events[0].offsets);
});
test('signed period index retained; finite replacement requires explicit action',()=>{
 const c=ctx(220,ref(220)),a=bindPitchContour(beat,c,degree('a',-1n),{mode:'align'}),p=createPitchContourProject({context:c,tempoMap:map,events:[a]});
 const h=createPitchDependencyHistory(p),finite=ctx(220,ref(220,ratio(5n,4n),ratio(3n,2n),['a','b'],null));
 assert.throws(()=>h.plan(finite,{retainReferenceIds:['ref']}),/invalid qualified/);
 const q=h.plan(finite,{retainReferenceIds:['ref'],actions:[{eventId:'beat',kind:'reassign',identity:degree('a'),mode:'follow'}]});
 near(beatPitchAt(realizeNativePitchContour(q.project.events[0],finite),0),cents(275));
 assert.equal(q.dependencies.events[0].periodIndex,0n);
});

test('distinct exact interval anchors must not collapse at binary64 precision',()=>{
 const c=ctx(220,null),a=ratio(3n,2n),b=m.composeIntervalValues(a,m.powerIntervalValue(ratio(2n),m.BigRational.from(1n,10n**20n)));
 assert.notEqual(m.intervalValueKey(a),m.intervalValueKey(b));
 const ia=m.intervalPitchIdentity('root',a),ib=m.intervalPitchIdentity('root',b);
 assert.equal(m.resolveMusicalPitch(c,ia).pitch,m.resolveMusicalPitch(c,ib).pitch);
 const events=[bindPitchContour(seconds('a'),c,ia,{mode:'align'}),bindPitchContour(seconds('b'),c,ib,{mode:'align'})];
 const p=createPitchContourProject({context:c,events});
 assert.throws(()=>createPitchDependencyHistory(p),/collapse numerically/);
});
test('reentrant edit cannot commit, undo, redo or issue a nested preview',()=>{
 const p=fixture(),h=createPitchDependencyHistory(p),c=ctx(240,ref(240)),plan=h.plan(c,{retainReferenceIds:['ref']});
 for(const operation of [()=>h.commit(plan),()=>h.undo(),()=>h.redo(),()=>h.plan(c,{retainReferenceIds:['ref']}),()=>h.edit(v=>v)]){
  assert.throws(()=>h.edit(v=>{operation();return v;}),/reentrant/);
  assert.equal(h.snapshot().version,0);assert.equal(h.snapshot().value,p);
 }
 assert.equal(h.commit(plan),true);
});
test('exact compensating root and degree changes retain sound and identity',()=>{
 const p=fixture(),h=createPitchDependencyHistory(p);
 const c=ctx(250,ref(250,ratio(11n,10n),ratio(33n,25n)));
 const q=h.plan(c,{retainReferenceIds:['ref']});
 near(q.dependencies.events[0].anchorPitch,cents(275));near(q.dependencies.events[1].anchorPitch,cents(330));
 assert.equal(q.project.events[0],p.events[0]);assert.equal(q.project.events[1],p.events[1]);
});

test('near compensation cannot masquerade as exact cancellation',()=>{
 const old=ctx(220,null),c=ctx(250,null),a=m.intervalPitchIdentity('root',ratio(5n,4n));
 const tiny=m.powerIntervalValue(ratio(2n),m.BigRational.from(1n,10n**20n));
 const b=m.intervalPitchIdentity('root',m.composeIntervalValues(ratio(11n,10n),tiny));
 const p=createPitchContourProject({context:old,events:[bindPitchContour(seconds('a'),old,a,{mode:'align'})]});
 const h=createPitchDependencyHistory(p);
 assert.equal(m.resolveMusicalPitch(old,a).pitch,m.resolveMusicalPitch(c,b).pitch);
 assert.throws(()=>h.plan(c,{actions:[{eventId:'a',kind:'reassign',identity:b,mode:'follow'}]}),/numerical precision/);
 assert.equal(h.snapshot().value,p);assert.equal(h.snapshot().version,0);
});
