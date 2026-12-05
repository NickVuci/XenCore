import test from 'node:test';
import assert from 'node:assert/strict';
import {createNote,createEvent} from '../../../packages/xen-music/index.mjs';
import {hzToPitch} from '../../../packages/xen-math/index.mjs';
import {DEFAULT_REFERENCE,MIN_PITCH,MAX_PITCH} from '../reference.mjs';
import {selectionRect,segmentIntersectsRect,eventIntersectsRect,marqueeIds,groupBounds,groupShift,previewGroup} from '../selection.mjs';
const note=(id,start,pitch,duration=1)=>createNote({id,start,pitch,duration});
const a=note('a',0,9000),b=note('b',2,9500);
const c=createEvent({id:'c',start:1,duration:3,amplitude:.14,pitchCurve:[{offsetSeconds:0,pitch:8000},{offsetSeconds:1,pitch:10000}]});
test('marquee is direction independent and intersects actual segments including held tails',()=>{
 const r=selectionRect(3,9500,1.9,10001);
 assert.deepEqual(r,selectionRect(1.9,10001,3,9500));
 assert.deepEqual([...marqueeIds([a,b,c],r)],['b','c']);
 assert.equal(eventIntersectsRect(c,selectionRect(3,9999,3.5,10001)),true);
 assert.equal(eventIntersectsRect(c,selectionRect(1.01,9900,1.1,10000)),false);
 assert.equal(eventIntersectsRect(a,selectionRect(1,9000,1,9000)),true);
 assert.equal(segmentIntersectsRect(0,0,10,10,selectionRect(4,5,6,7)),true);
 assert.equal(segmentIntersectsRect(0,0,10,10,selectionRect(0,8,2,9)),false);
 assert.deepEqual([...marqueeIds([a,b,c],r,['a','b'])],['a','b','c']);
});
test('group motion clamps all members together and preserves timing, contour, gain and relative pitch',()=>{
 const events=[a,b,c],bounds=groupBounds(events);
 const delta=groupShift(bounds,a.pitchCurve[0].pitch,-100,1e6,DEFAULT_REFERENCE);
 assert.equal(delta.deltaSeconds,0);assert.equal(delta.deltaCents,MAX_PITCH-bounds.high);
 const map=previewGroup(events,delta);
 for(const e of events){const n=map.get(e.id);assert.equal(n.duration,e.duration);assert.equal(n.start,e.start);assert.equal(n.amplitude,e.amplitude);assert.deepEqual(n.pitchCurve.map(p=>p.offsetSeconds),e.pitchCurve.map(p=>p.offsetSeconds));for(let i=0;i<e.pitchCurve.length;i++)assert.ok(Math.abs(n.pitchCurve[i].pitch-e.pitchCurve[i].pitch-delta.deltaCents)<1e-9);}
 const low=groupShift(bounds,9000,1,-1e6,DEFAULT_REFERENCE);assert.equal(low.deltaCents,MIN_PITCH-bounds.low);
 assert.equal(previewGroup(events,{deltaSeconds:0,deltaCents:0}).get('a'),a);
});
test('pitch lock snaps only the dragged anchor; horizontal movement stays off-grid',()=>{
 const anchor=hzToPitch(330),events=[note('a',1,anchor),note('b',2,anchor+123)];
 const ref={...DEFAULT_REFERENCE,snapEnabled:true},bounds=groupBounds(events);
 const horizontal=groupShift(bounds,anchor,.5,0,ref,false);
 assert.equal(horizontal.deltaCents,0);
 const vertical=groupShift(bounds,anchor,0,500,ref,true),map=previewGroup(events,vertical);
 assert.ok(Math.abs(map.get('a').pitchCurve[0].pitch-hzToPitch(440))<1e-8);
 assert.ok(Math.abs(map.get('b').pitchCurve[0].pitch-map.get('a').pitchCurve[0].pitch-123)<1e-8);
});
