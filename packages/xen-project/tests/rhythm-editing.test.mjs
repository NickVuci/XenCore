// B.07.5: what a selection's timing allows equals the rules that were in force before, in every
// combination, and stored beats read back exactly (B07-D22).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as music from '../../xen-music/index.mjs';
import * as rhythm from '../../xen-rhythm/index.mjs';
import {createPitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
import {mixedBeat,timingEdits} from '../rhythm-editing-model.mjs';

const sec=music.createSecondsEvent({id:'s',start:.5,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:6000}]});
const beat=music.createBeatEvent({anchor:'beats',id:'b',startBeat:'7/2',durationBeats:'1',amplitude:.1,pitchCurve:[{offsetBeats:'0',pitch:6000}]});
const inSeconds=music.createPitchContourProject({events:[sec]}).events[0];
const context=(o={})=>({mapped:true,grids:1,snapLevels:2,isBound:()=>false,...o});

// The rules exactly as the app applied them before B.07.5 (independent oracle).
function legacy(chosen,{mapped,grids,snapLevels,isBound}){
 const anchors=new Set(chosen.map(e=>e.anchor)),n=chosen.length;
 return {toBeats:!(!n||!mapped||anchors.size===1&&anchors.has('beats')||chosen.some(e=>isBound(e)&&e.anchor!=='beats')),
  toSeconds:!(!n||!anchors.has('beats')||chosen.some(e=>isBound(e)&&e.anchor!=='seconds')),
  quantize:!(!n||!grids||anchors.size>1||!snapLevels)};
}
test('R-029 what is allowed matches the established rules in every combination',()=>{
 const selections=[[],[inSeconds],[beat],[inSeconds,beat]];
 for(const chosen of selections)for(const mapped of [true,false])for(const grids of [0,1])for(const snapLevels of [0,2])for(const bound of selections){
  const c=context({mapped,grids,snapLevels,isBound:e=>bound.includes(e)}),edits=timingEdits(chosen,c),want=legacy(chosen,c);
  for(const k of ['toBeats','toSeconds','quantize'])assert.equal(edits[k]===null,want[k],k+' '+JSON.stringify({n:chosen.length,mapped,grids,snapLevels,bound:bound.length}));
 }
});
test('the reason is the first thing in the way',()=>{
 const why=(chosen,o)=>{const e=timingEdits(chosen,context(o));return [e.toBeats,e.toSeconds,e.quantize];};
 assert.deepEqual(why([]),['empty','empty','empty']);
 assert.deepEqual(why([inSeconds]),[null,'already',null]);assert.deepEqual(why([beat]),['already',null,null]);
 assert.deepEqual(why([inSeconds,beat]),[null,null,'mixed']);
 assert.deepEqual(why([inSeconds],{mapped:false}),['no-tempo','already',null]);
 assert.deepEqual(why([inSeconds,beat],{isBound:()=>true}),['bound','bound','mixed']);
 assert.equal(why([inSeconds],{grids:0,snapLevels:0})[2],'no-grid');assert.equal(why([inSeconds],{snapLevels:0})[2],'no-level');
 assert.equal(why([inSeconds],{timeSnap:false})[2],'snap-off');assert.equal(why([inSeconds],{timeSnap:false})[0],null,'anchoring does not depend on snapping');
 const {count,beats,seconds,mixed,boundBeats,boundSeconds}=timingEdits([inSeconds,beat],context({isBound:e=>e===beat}));
 assert.deepEqual({count,beats,seconds,mixed,boundBeats,boundSeconds},{count:2,beats:1,seconds:1,mixed:true,boundBeats:1,boundSeconds:0});
});
test('the edit commands enforce the same rules',()=>{
 const grid=rhythm.createReferenceCollection([{id:'main',grid:rhythm.createReferenceGrid({period:4,levels:[rhythm.equalReferenceLevel(4,4,{id:'pulse',parentId:'cycle'})]})}]);
 const open=(events,o={})=>createPitchWorkstationSession(createPitchDocument({project:music.createPitchContourProject({tempoMap:rhythm.createConstantTempoMap(120),events}),rhythm:grid,...o}));
 const h=open([sec,beat]);
 h.commit(h.prepare({kind:'convert-time',ids:['s'],anchor:'beats'}),'Anchor');assert.equal(h.snapshot().value.project.events[0].anchor,'beats');h.undo();
 h.commit(h.prepare({kind:'convert-time',ids:['b'],anchor:'seconds'}),'Anchor');assert.equal(h.snapshot().value.project.events[1].anchor,'seconds');
 const free=createPitchWorkstationSession(createPitchDocument({project:music.createPitchContourProject({events:[sec]})}));
 assert.throws(()=>free.prepare({kind:'convert-time',ids:['s'],anchor:'beats'}),undefined,'no tempo map');
});
test('R-030 stored beats read back exactly as mixed numbers',()=>{
 for(const [v,t] of [['7/2','3 + 1/2'],['-7/2','−3 − 1/2'],['1/3','1/3'],['-1/3','−1/3'],['4/1','4'],['0/1','0'],['22/7','3 + 1/7']])assert.equal(mixedBeat(v),t);
});
