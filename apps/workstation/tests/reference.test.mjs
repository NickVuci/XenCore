import test from 'node:test';
import assert from 'node:assert/strict';
import {hzToPitch,pitchToHz,ratioToCents} from '../../../public/xen-tune-core.browser.js';
import {createNote,createEvent,createProject} from '../../../packages/xen-music/index.mjs';
import {DEFAULT_REFERENCE,MIN_PITCH,MAX_PITCH,validateReference,parsePeriod,displayPeriod,
  snapPitch,visibleGuides,retuneEvent} from '../reference.mjs';
import {serializeWorkstation,deserializeWorkstation} from '../project-file.mjs';
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
const ref=(extra={})=>validateReference({...DEFAULT_REFERENCE,...extra});
const note=createNote({id:'note',start:.125,duration:1.25,pitch:hzToPitch(317.25)});
const curve=createEvent({id:'curve',start:.5,duration:2,amplitude:.15,pitchCurve:[
  {offsetSeconds:0,pitch:hzToPitch(218)},{offsetSeconds:1,pitch:hzToPitch(487)},
  {offsetSeconds:2,pitch:hzToPitch(349)}]});

test('ratio, decimal and cents periods; no octave assumption',()=>{
  assert.equal(parsePeriod('2/1','ratio'),1200);
  close(parsePeriod('3/2','ratio'),ratioToCents(1.5));
  close(parsePeriod('1.5','ratio'),parsePeriod(' 3 / 2 ','ratio'));
  close(parsePeriod('3','ratio'),ratioToCents(3));
  assert.equal(parsePeriod('123.456','cents'),123.456);
  close(parsePeriod(displayPeriod(700.125,'ratio'),'ratio'),700.125);
  assert.equal(displayPeriod(700.125,'cents'),'700.125');
  for(const value of ['','0','-1','NaN','Infinity','1/0','2/3','1','3/2/1','0x10'])
    assert.throws(()=>parsePeriod(value,'ratio'));
  for(const value of ['0','-100','Infinity','NaN','1/2'])
    assert.throws(()=>parsePeriod(value,'cents'));
});
test('arbitrary periods generate ascending root repetitions above and below',()=>{
  for(const ratio of [2,3,1.5,Math.sqrt(2)]){
    const r=ref({periodCents:ratioToCents(ratio)});
    const {guides,dense}=visibleGuides(r,MIN_PITCH,MAX_PITCH);
    assert.equal(dense,false);
    assert.ok(guides.some(g=>g.index===0));
    assert.ok(guides.some(g=>g.index<0));
    assert.ok(guides.some(g=>g.index>0));
    for(const g of guides)close(pitchToHz(g.pitch)/(220*ratio**g.index),1);
  }
});
test('nearest logarithmic snap and audible/constrained range',()=>{
  const r=ref({periodCents:ratioToCents(1.5)});
  close(pitchToHz(snapPitch(hzToPitch(317.25),r)),330);
  close(pitchToHz(snapPitch(hzToPitch(140),r)),220/1.5);
  close(pitchToHz(snapPitch(hzToPitch(490),r)),495);
  const midpoint=(hzToPitch(220)+hzToPitch(330))/2;
  close(pitchToHz(snapPitch(midpoint-.001,r)),220);
  close(pitchToHz(snapPitch(midpoint+.001,r)),330);
  const low=snapPitch(MIN_PITCH,r),high=snapPitch(MAX_PITCH,r);
  assert.ok(low>=MIN_PITCH&&high<=MAX_PITCH);
  assert.equal(snapPitch(hzToPitch(280),r,hzToPitch(250),hzToPitch(300)),null);
  close(pitchToHz(snapPitch(hzToPitch(280),r,hzToPitch(300),hzToPitch(340))),330);
});
test('root boundary, dense guides and independent visibility',()=>{
  for(const rootHz of [15,16000]){
    const r=ref({rootHz});
    assert.equal(snapPitch(hzToPitch(rootHz),r),hzToPitch(rootHz));
  }
  const r=ref({periodCents:.01,snapEnabled:true});
  const dense=visibleGuides(r,MIN_PITCH,MAX_PITCH);
  assert.equal(dense.dense,true);assert.equal(dense.guides.length,1);
  const hidden=ref({...r,showGuides:false});
  assert.deepEqual(visibleGuides(hidden,MIN_PITCH,MAX_PITCH),{guides:[],dense:false});
  assert.equal(snapPitch(hzToPitch(317.25),hidden),snapPitch(hzToPitch(317.25),r));
  for(const extra of [{rootHz:0},{rootHz:16001},{rootHz:NaN},{periodCents:0},
    {periodCents:Infinity},{periodCents:1e-30},{showGuides:1},{snapEnabled:'false'},{unknown:1}])
    assert.throws(()=>ref(extra));
});
test('explicit retune changes only selected event pitch points',()=>{
  const p=createProject([note,curve]),r=ref({periodCents:ratioToCents(1.5)});
  const q=retuneEvent(p,'curve',r);
  assert.deepEqual(q.events[0],p.events[0]);
  assert.deepEqual(q.events[1].pitchCurve.map(x=>x.offsetSeconds),[0,1,2]);
  for(const [i,hz] of [220,495,330].entries())close(pitchToHz(q.events[1].pitchCurve[i].pitch),hz);
  assert.equal(q.events[1].start,curve.start);assert.equal(q.events[1].duration,curve.duration);
  assert.equal(q.events[1].amplitude,curve.amplitude);
  assert.deepEqual(p.events[1],curve);
  assert.throws(()=>retuneEvent(p,'missing',r));
});
test('workstation envelope stores reference separately; accepts old music-only projects',()=>{
  const p=createProject([note,curve]),r=ref({rootHz:432,periodCents:ratioToCents(3),snapEnabled:true,showGuides:false});
  const json=serializeWorkstation(p,r),raw=JSON.parse(json);
  assert.equal(raw.format,'xen-workstation-v1');assert.deepEqual(raw.music,p);assert.deepEqual(raw.reference,r);
  assert.deepEqual(deserializeWorkstation(json),{music:p,reference:r});
  assert.deepEqual(deserializeWorkstation(JSON.stringify(p)),{music:p,reference:DEFAULT_REFERENCE});
  for(const value of [{...raw,extra:1},{...raw,reference:{...r,rootHz:0}},
    {...raw,music:{format:'bad',events:[]}},{format:'xen-workstation-v1',music:p},null])
    assert.throws(()=>deserializeWorkstation(JSON.stringify(value)));
});
