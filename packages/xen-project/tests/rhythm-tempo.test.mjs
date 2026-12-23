// B.07.4 Tempo model: point table, playhead read-out, timing consequences,
// graph lane sampling and gesture rationalisation. Oracles are literal exact
// strings or closed-form analytic values, never the function under test.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as music from '../../xen-music/index.mjs';
import * as r from '../../xen-rhythm/index.mjs';
import {createPitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
import {parseTempoEditor} from '../tempo-editor.mjs';
import * as T from '../rhythm-tempo-model.mjs';

const seconds=music.createSecondsEvent({id:'s',start:.5,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:6000}]});
const beats=music.createBeatEvent({anchor:'beats',id:'b',startBeat:'1',durationBeats:'2',amplitude:.1,pitchCurve:[{offsetBeats:'0',pitch:6000},{offsetBeats:'1',pitch:6100},{offsetBeats:'2',pitch:6200}]});
const doc=(map=r.createConstantTempoMap(60))=>createPitchDocument({project:music.createPitchContourProject({tempoMap:map,events:[seconds,beats]})});
const rows=(...list)=>list.map(([beat,bpm,interpolation])=>({beat,bpm,interpolation}));

test('R-025 table rows and exact text commit identical canonical maps',()=>{
 const table=T.tempoMapFromRows('-0.25',rows(['-0.5','60','linear-period'],['1.5','120','linear-bpm'],['7/2','60','step']));
 const text=parseTempoEditor('-1/4','-1/2 60 linear-period\n3/2 120 linear-bpm\n7/2 60 step');
 assert.equal(r.serializeTempoMap(table),r.serializeTempoMap(text));
 assert.equal(table.startSeconds,'-1/4');assert.deepEqual(table.points.map(p=>p.beat),['-1/2','3/2','7/2']);
 // Display rows are compact and parse back to the same map.
 assert.deepEqual(T.tempoRows(table),rows(['-0.5','60','linear-period'],['1.5','120','linear-bpm'],['3.5','60','step']));
 assert.equal(T.tempoStartText(table),'-0.25');
 assert.equal(r.serializeTempoMap(T.tempoMapFromRows(T.tempoStartText(table),T.tempoRows(table))),r.serializeTempoMap(table));
 assert.equal(T.tempoMapFromRows('0',rows(['0','120.5','step'])).points[0].bpm,'241/2');
 assert.equal(T.tempoMapFromRows('0',rows(['1/3','100','step'])).points[0].beat,'1/3','non-terminating fractions stay exact');
});

test('the point table rejects what the text editor rejects, naming the row',()=>{
 const bad=[
  [rows(['0','120','linear-bpm']),/last row.*step/],[rows(['0','0','step']),/Row 1 ♩ must be greater than zero/],
  [rows(['0','120','step'],['0','90','step']),/Row 2 beat must be later than row 1/],[rows(['1','120','step'],['0','90','step']),/Row 2 beat/],
  [rows(['0','120','unknown']),/curve must be/],[rows(['0','1000001','step']),/numerical evaluation envelope/],[rows(['x','120','step']),/Row 1 beat/],
  [rows(['0','-5','step']),/Row 1 ♩/],[[],/1–4096/]
 ];
 for(const [list,error] of bad)assert.throws(()=>T.tempoMapFromRows('0',list),error);
 assert.throws(()=>T.tempoMapFromRows('soon',rows(['0','120','step'])),/Start seconds/);
});

test('point operations keep untouched points byte-identical',()=>{
 const base=parseTempoEditor('0','0 60 linear-period\n4 120 linear-bpm\n8 60 step');
 const moved=T.moveTempoPoint(base,1,{bpm:'90'});
 assert.deepEqual(moved.points[0],base.points[0]);assert.deepEqual(moved.points[2],base.points[2]);assert.equal(moved.points[1].bpm,'90/1');assert.equal(moved.points[1].beat,'4/1');
 // Inserted inside a linear-period ramp: continues the ramp, tempo there to 0.01.
 // Oracle: linear period 1 s → 0.5 s over 4 beats, at beat 2 the period is 0.75 s → 80 BPM.
 const added=T.insertTempoPoint(base,'2');
 assert.deepEqual(added.points[1],{beat:'2/1',bpm:'80/1',interpolation:'linear-period'});
 for(const i of [0,2,3])assert.deepEqual(added.points[i],base.points[i===0?0:i-1]);
 const after=T.insertTempoPoint(base,'10',{bpm:'100'});assert.deepEqual(after.points.at(-1),{beat:'10/1',bpm:'100/1',interpolation:'step'});assert.equal(after.points[2].interpolation,'step');
 assert.throws(()=>T.insertTempoPoint(base,'4'),/already a tempo point at beat 4/);
 const dropped=T.removeTempoPoint(base,2);assert.deepEqual(dropped.points.map(p=>p.interpolation),['linear-period','step'],'the new last point holds');
 assert.deepEqual(T.removeTempoPoint(base,1).points,[base.points[0],base.points[2]]);
 assert.throws(()=>T.removeTempoPoint(base,0),/first tempo point/);
 assert.throws(()=>T.moveTempoPoint(base,1,{beat:'8'}),/between its neighbours/);
 assert.equal(T.moveTempoPoint(base,0,{beat:'3',bpm:'61'}).points[0].beat,'0/1','the first point keeps its beat');
});

test('B07-D07 gesture rationalisation and neighbour clamp',()=>{
 assert.equal(T.rationaliseBeat(1.01),'1/1');assert.equal(T.rationaliseBeat(1.02),'49/48');assert.equal(T.rationaliseBeat(-0.26),'-1/4');
 assert.equal(T.rationaliseBpm(120.004),'120/1');assert.equal(T.rationaliseBpm(96.427),'9643/100');assert.equal(T.rationaliseBpm(96.45),'1929/20');assert.equal(T.rationaliseBpm(-3),'1/100');
 const map=parseTempoEditor('0','0 60 step\n2 90 step\n4 120 step');
 assert.equal(T.dragTempoPoint(map,1,2.52),'121/48');
 assert.equal(T.dragTempoPoint(map,1,9),'191/48','clamped strictly before the next point');
 assert.equal(T.dragTempoPoint(map,1,-3),'1/48','clamped strictly after the previous point');
 assert.equal(T.dragTempoPoint(map,1,2.52,'3'),'3/1','an admissible snap target wins');
 assert.equal(T.dragTempoPoint(map,1,2.52,'4'),'121/48','an inadmissible snap target is ignored');
 assert.equal(T.dragTempoPoint(map,2,100),'100/1','the last point is free to move later');
 assert.equal(T.dragTempoPoint(map,0,3),'0/1','the first point keeps its beat');
 const tight=parseTempoEditor('0','0 60 step\n1/96 60 step\n1/48 60 step');assert.equal(T.dragTempoPoint(tight,1,0),null,'no 1/48 position fits');
});

test('timing consequences: beat notes move, seconds notes stay',()=>{
 const p=doc().project;
 assert.deepEqual(T.tempoChangeCounts(p,p.tempoMap,p.tempoMap),{beats:1,moved:0,seconds:1,unknown:0});
 assert.deepEqual(T.tempoChangeCounts(p,p.tempoMap,r.createConstantTempoMap(120)),{beats:1,moved:1,seconds:1,unknown:0});
 // A change after the note's end (beat 3) moves nothing.
 assert.equal(T.tempoChangeCounts(p,p.tempoMap,parseTempoEditor('0','0 60 step\n5 90 step')).moved,0);
 // A change at beat 2 keeps the start (beat 1) and the middle knot (beat 2) but moves the end.
 assert.equal(T.tempoChangeCounts(p,p.tempoMap,parseTempoEditor('0','0 60 step\n2 90 step')).moved,1);
});

test('one undoable tempo edit; identical maps are a no-op',()=>{
 const host=createPitchWorkstationSession(doc());
 assert.equal(T.planTempoMap(host.snapshot().value,r.createConstantTempoMap(60)),null);
 const next=T.insertTempoPoint(host.snapshot().value.project.tempoMap,'2',{bpm:'120'}),plan=T.planTempoMap(host.snapshot().value,next,'Add tempo point');
 assert.equal(plan.command.kind,'tempo');
 const before=host.snapshot();assert.ok(host.commit(host.prepare(plan.command),plan.label));
 const after=host.snapshot();assert.equal(after.undoLabel,'Add tempo point');assert.notEqual(after.revision,before.revision);
 const ev=id=>after.realized.events.find(e=>e.id===id);
 assert.equal(ev('s').start,.5,'seconds note fixed');
 // Oracle: beat 1 at 60 BPM = 1 s; beat 1→2 = 1 s, beat 2→3 at 120 BPM = 0.5 s.
 assert.equal(ev('b').start,1);assert.equal(ev('b').duration,1.5);
 host.undo();assert.equal(host.snapshot().value.project.tempoMap.points.length,1);
});
