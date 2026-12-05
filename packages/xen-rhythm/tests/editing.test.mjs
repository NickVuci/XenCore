import test from 'node:test';import assert from 'node:assert/strict';
import {createReferenceGrid,createConstantTempoMap,createTempoMap,projectRhythmicGuides,snapRhythmicTime,projectBeat,inverseProjectedBeat} from '../index.mjs';
const grid=createReferenceGrid({period:1,levels:[{id:'pulse',role:'pulse',steps:['1/3','2/3']}]});
test('exact projected unequal guides, inclusive ranges and physical-time snapping',()=>{
 const map=createConstantTempoMap(120);
 assert.deepEqual(projectRhythmicGuides(grid,map,0,1).map(g=>g.beat),['0/1','1/3','1/1','4/3','2/1']);
 assert.equal(projectBeat(map,'1/3').exactSeconds,'1/6');
 assert.equal(inverseProjectedBeat(map,.25),'1/2');
 assert.equal(snapRhythmicTime(grid,map,.2).beat,'1/3');
 assert.throws(()=>projectRhythmicGuides(grid,map,0,100,{maxGuides:2}),/limit/i);
});
test('nonlinear projection chooses nearest in seconds, retains exact guide identity',()=>{
 const map=createTempoMap({startSeconds:0,points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:4,bpm:240,interpolation:'step'}]});
 const a=projectBeat(map,'1/3'),b=projectBeat(map,1);
 assert.equal(a.exactSeconds,null);
 assert.equal(snapRhythmicTime(grid,map,(a.seconds+b.seconds)/2-.0001).beat,'1/3');
 assert.equal(snapRhythmicTime(grid,map,(a.seconds+b.seconds)/2+.0001).beat,'1/1');
});

test('linear-period projection and rational inverse use exact arithmetic where available',()=>{
 const map=createTempoMap({startSeconds:0,points:[{beat:0,bpm:60,interpolation:'linear-period'},{beat:2,bpm:120,interpolation:'step'}]});
 assert.equal(projectBeat(map,1).exactSeconds,'7/8');
 assert.equal(inverseProjectedBeat(map,.875),'1/1');
 assert.equal(projectBeat(map,2).exactSeconds,'3/2');
});
