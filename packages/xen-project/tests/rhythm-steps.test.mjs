// A lane as steps. The expected patterns and beats are written out by hand, not derived through the model.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as music from '../../xen-music/index.mjs';
import * as r from '../../xen-rhythm/index.mjs';
import {createPitchDocument,encodePitchDocument,decodePitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
import {presetGrid} from '../rhythm-rail-model.mjs';
import * as L from '../rhythm-lanes-model.mjs';
import {laneSteps,spreadHits,planLaneHits,laneHitsBetween,planBar} from '../rhythm-steps-model.mjs';

const event=music.createBeatEvent({anchor:'beats',id:'b',startBeat:'1/3',durationBeats:'2',amplitude:.1,pitchCurve:[{offsetBeats:'0',pitch:6000},{offsetBeats:'2',pitch:6200}]});
const doc=(extra={})=>createPitchDocument({project:music.createPitchContourProject({tempoMap:r.createConstantTempoMap(120),events:[event]}),rhythm:r.createReferenceCollection([{id:'main',grid:presetGrid('4/4','2')}]),...extra});
const session=d=>createPitchWorkstationSession(d),commit=(h,plan)=>h.commit(h.prepare(plan.command),plan.label);
const grid=(d,id)=>d.rhythm.grids.find(e=>e.id===id).grid;

test('hits spread evenly: known patterns, always the asked number, and gaps that differ by at most one',()=>{
 const text=(k,n)=>spreadHits(k,n).join('');
 assert.equal(text(3,8),'10010010');assert.equal(text(5,8),'10101101');
 assert.equal(text(4,16),'1000100010001000');assert.equal(text(2,5),'10010');assert.equal(text(7,7),'1111111');assert.equal(text(0,4),'0000');
 for(let n=1;n<=32;n++)for(let k=1;k<=n;k++){
  const hits=spreadHits(k,n),at=hits.flatMap((h,i)=>h?[i]:[]),gaps=at.map((x,i)=>(i+1<at.length?at[i+1]:at[0]+n)-x);
  assert.equal(at.length,k);assert.equal(at[0],0);assert.ok(Math.max(...gaps)-Math.min(...gaps)<=1,k+' in '+n);
 }
 for(const bad of [[-1,4],[5,4],[1.5,4],[1,0]])assert.throws(()=>spreadHits(...bad),RangeError);
});

test('a lane reads as steps, and setting them is one edit that survives saving',()=>{
 const h=session(doc());commit(h,L.planAddLane(h.snapshot().value,{kind:'pulses',count:3,fromId:'main'}));
 let d=h.snapshot().value;
 assert.deepEqual(laneSteps(grid(d,'poly3')),{levelId:'pulse',period:'4/1',origin:'0/1',starts:['0/1','4/3','8/3'],hits:[1,1,1]});
 assert.equal(planLaneHits(d,'poly3',[1,1,1]),null);
 commit(h,planLaneHits(d,'poly3',[2,0,1]));d=h.snapshot().value;
 assert.deepEqual(grid(d,'poly3').levels[0].accents,['2/1','0/1','1/1']);assert.deepEqual(laneSteps(grid(d,'poly3')).hits,[2,0,1]);
 assert.deepEqual(laneSteps(grid(decodePitchDocument(encodePitchDocument(d)),'poly3')).hits,[2,0,1]);
 // The subdivision keeps its place, and everything on again leaves nothing saved.
 commit(h,planLaneHits(d,'main',[1,0,1,0]));assert.deepEqual(grid(h.snapshot().value,'main').levels.map(l=>l.id),['pulse','subdivision']);
 commit(h,planLaneHits(h.snapshot().value,'poly3',[1,1,1]));assert.equal(grid(h.snapshot().value,'poly3').levels[0].accents??null,null);
 assert.deepEqual(h.snapshot().value.project.events,doc().project.events);
 assert.throws(()=>planLaneHits(d,'poly3',[1,1]),/each of the 3 steps/);assert.throws(()=>planLaneHits(d,'poly3',[1,1,3]),RangeError);assert.throws(()=>planLaneHits(d,'no',[1]),/Unknown lane/);
});

test('sounding steps between two beats: silent ones left out, offsets kept, and no step lost or twice where windows meet',()=>{
 const g=r.createReferenceGrid({period:3,origin:'1/2',levels:[{id:'pulse',role:'pulse',parentId:'cycle',steps:['2','1'],accents:['2','1']}]});
 assert.deepEqual(laneHitsBetween(g,0,7),[{beat:.5,step:0,hit:2},{beat:2.5,step:1,hit:1},{beat:3.5,step:0,hit:2},{beat:5.5,step:1,hit:1},{beat:6.5,step:0,hit:2}]);
 const quiet=r.createReferenceGrid({period:4,levels:[{id:'pulse',role:'pulse',parentId:'cycle',steps:['1','1','1','1'],accents:['1','0','1','0']}]});
 assert.deepEqual(laneHitsBetween(quiet,0,8).map(h=>h.beat),[0,2,4,6]);assert.deepEqual(laneHitsBetween(quiet,4,4),[]);
 const seven=L.laneGrid({mode:'span',count:7,period:4,sub:null,origin:0}),pieces=[];
 for(let k=0;k<400;k++)pieces.push(...laneHitsBetween(seven,k*.13,(k+1)*.13).map(h=>h.beat));
 assert.deepEqual(pieces,laneHitsBetween(seven,0,400*.13).map(h=>h.beat));
});

test('adding a lane for every track is one edit to undo',()=>{
 const tracks=[{id:'t1',name:'Bass',rhythm:'main'},{id:'t2',name:'Chords',rhythm:'main',tuning:'x'}],h=session(doc({tracks}));
 const before=h.snapshot().value,plan=L.planAddLane(before,{kind:'pulses',count:5,fromId:'main',everyTrack:true});commit(h,plan);
 const after=h.snapshot().value;assert.deepEqual(after.rhythm.grids.map(e=>e.id),['main','poly5']);
 assert.deepEqual(after.tracks.map(t=>t.rhythm),[undefined,undefined]);assert.deepEqual(after.tracks.map(t=>[t.name,t.tuning]),[['Bass',undefined],['Chords','x']]);
 h.undo();assert.equal(encodePitchDocument(h.snapshot().value),encodePitchDocument(before));assert.equal(h.snapshot().canUndo,false);
 // Nothing to change on the tracks, or not asked for: the command says nothing about them.
 assert.ok(!Object.hasOwn(L.planAddLane(before,{kind:'pulses',count:5,fromId:'main'}).command,'tracks'));
 assert.ok(!Object.hasOwn(L.planAddLane(doc(),{kind:'pulses',count:5,fromId:'main',everyTrack:true}).command,'tracks'));
});

test('pulses that fill the bar follow it when it changes, in one edit; a bar of its own does not',()=>{
 const h=session(doc()),add=o=>{commit(h,L.planAddLane(h.snapshot().value,o));};
 add({kind:'pulses',count:3,fromId:'main'});add({kind:'signature',beats:4,denominator:4});add({kind:'signature',beats:7,denominator:8});
 commit(h,planLaneHits(h.snapshot().value,'poly3',[1,0,1]));
 const before=h.snapshot().value,plan=planBar(before,'main',{top:5});commit(h,plan);const d=h.snapshot().value;
 const labels=x=>x.rhythm.grids.map(e=>L.signatureLabel(L.readLane(e.grid)));
 assert.deepEqual(labels(before),['4/4','3 in 4','4/4','7/8']);assert.deepEqual(labels(d),['5/4','3 in 5','4/4','7/8']);
 assert.deepEqual(laneSteps(grid(d,'poly3')).hits,[1,0,1],'its hits stay');
 h.undo();assert.equal(encodePitchDocument(h.snapshot().value),encodePitchDocument(before));
 assert.equal(planBar(before,'main',{top:4}),null);
 commit(h,planBar(before,'main',{sub:{count:3}}));assert.deepEqual(labels(h.snapshot().value),labels(before));
});
