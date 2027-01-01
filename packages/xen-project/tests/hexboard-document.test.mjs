// Optional `hexboard` section: the layout chosen for each tuning of a song. Nothing is written without one, it is checked
// like the rest of the file, and it stays through every other edit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as music from '../../xen-music/index.mjs';
import * as r from '../../xen-rhythm/index.mjs';
import {createPitchDocument,encodePitchDocument,decodePitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
import {planRail} from '../tuning-rail-model.mjs';
import * as H from '../hexboard-document.mjs';

const {context}=planRail(null,{rootHz:220,period:'2/1',scale:null,tuning:{family:'equal',divisions:31}});
const note=(id,start,pitch=9000)=>music.createSecondsEvent({id,start,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch}]});
const doc=(hexboard=null)=>createPitchDocument({project:music.createPitchContourProject({context,tempoMap:r.createConstantTempoMap(120),events:[note('e',.5)]}),hexboard});
const compact={steps:31,right:-5,upRight:3,shift:-1},one={layouts:{tuning:compact}};

test('a song without a chosen layout is written as it always was',()=>{
 const text=encodePitchDocument(doc());assert.equal(Object.hasOwn(JSON.parse(text),'hexboard'),false);
 for(const nothing of [null,undefined,{},{layouts:{}}])assert.equal(encodePitchDocument(doc(nothing)),text);
 // And so is every sample, which is all of them from before this part existed.
 const samples=new URL('../samples/',import.meta.url);
 for(const name of readdirSync(samples).filter(n=>n.endsWith('.json')&&n!=='index.json')){
  const file=readFileSync(new URL(name,samples),'utf8').trimEnd(),read=decodePitchDocument(file);assert.equal(read.hexboard,null,name);assert.equal(encodePitchDocument(read),file,name);
 }
});

test('it comes back as it was saved, in one form',()=>{
 const text=encodePitchDocument(doc({layouts:{tuning:{shift:-1,upRight:3,right:-5,steps:31},edo12:{steps:12,right:2,upRight:7,shift:0}}}));
 assert.ok(text.endsWith('"hexboard":{"layouts":{"edo12":{"steps":12,"right":2,"upRight":7,"shift":0},"tuning":{"steps":31,"right":-5,"upRight":3,"shift":-1}}}}'));
 const again=decodePitchDocument(text);assert.equal(encodePitchDocument(again),text);assert.deepEqual(again.hexboard.layouts.tuning,compact);
 assert.ok(Object.isFrozen(again.hexboard.layouts.tuning));
});

test('a layout by generators keeps how the chain goes on, and one without says nothing of it',()=>{
 const wilson={steps:21,right:-11,upRight:-10,shift:2,chain:1},text=encodePitchDocument(doc({layouts:{tuning:compact,'temperament-1':wilson}}));
 assert.ok(text.includes('"temperament-1":{"steps":21,"right":-11,"upRight":-10,"shift":2,"chain":1},"tuning":{"steps":31,"right":-5,"upRight":3,"shift":-1}'));assert.equal(encodePitchDocument(decodePitchDocument(text)),text);
 assert.deepEqual(H.hexLayoutFor(decodePitchDocument(text).hexboard,'temperament-1',21),{right:-11,upRight:-10,shift:2,chain:1});
 for(const chain of [10,.5,'1',null])assert.throws(()=>doc({layouts:{tuning:{...wilson,chain}}}),/chain/);
});

test('anything else in it is refused, with its place',()=>{
 const layout=x=>({layouts:{tuning:{...compact,...x}}});
 for(const [bad,where] of [[layout({right:1.5}),/right/],[layout({upRight:'3'}),/upRight/],[layout({shift:null}),/shift/],[layout({steps:0}),/steps/],[layout({steps:513}),/steps/],
  [layout({right:1000}),/right/],[layout({shift:1e6}),/shift/],[layout({right:0,upRight:0}),/same step/],[layout({turn:1}),/tuning/],[{layouts:[]},/layouts/],[{layouts:{tuning:null}},/tuning/],
  [{layouts:{'':compact}},/id/],[{layouts:{['x'.repeat(129)]:compact}},/id/],[{keys:{}},/hexboard/],[[],/hexboard/],[7,/hexboard/]])
  assert.throws(()=>doc(bad),where,JSON.stringify(bad));
 const {right:_,...missing}=compact;assert.throws(()=>doc({layouts:{tuning:missing}}),/tuning/);
 assert.throws(()=>decodePitchDocument(encodePitchDocument(doc(one)).replace('"hexboard"','"hexbord"')),/unexpected/);
 assert.throws(()=>H.validateHexboard(JSON.parse('{"layouts":{"__proto__":{"steps":12,"right":1,"upRight":2,"shift":0}}}')),/id/);
});

test('a layout is for a tuning with as many steps as it had',()=>{
 const {hexboard}=doc(one);assert.deepEqual(H.hexLayoutFor(hexboard,'tuning',31),{right:-5,upRight:3,shift:-1});
 assert.equal(H.hexLayoutFor(hexboard,'tuning',12),null);assert.equal(H.hexLayoutFor(hexboard,'edo19',31),null);assert.equal(H.hexLayoutFor(hexboard,'toString',31),null);assert.equal(H.hexLayoutFor(null,'tuning',31),null);
});

test('one step to undo, and every other edit leaves it alone',()=>{
 const h=createPitchWorkstationSession(doc()),{project}=h.snapshot().value,live=['tuning'],set=layout=>x=>H.withHexLayout(x,'tuning',layout,live);
 assert.equal(h.editHexboard(set(compact),'Change to Compact'),true);assert.equal(h.snapshot().undoLabel,'Change to Compact');assert.equal(h.snapshot().dirty,true);
 assert.equal(h.snapshot().value.project,project,'no note has changed');assert.equal(h.editHexboard(set(compact)),false,'the same layout again is no edit');
 h.commit(h.prepare({kind:'draw',event:note('n',2)}),'Draw');h.commit(h.prepare({kind:'tempo',tempoMap:r.createConstantTempoMap(90)}),'Tempo');h.commit(h.prepare({kind:'delete',ids:['e']}),'Delete');
 h.editGuides(()=>({grid:true}));h.editTracks(()=>[{id:'t1',name:'Track 1'},{id:'t2',name:'Bass'}]);h.editSound(s=>s);
 assert.deepEqual(h.snapshot().value.hexboard,one);assert.deepEqual(decodePitchDocument(encodePitchDocument(h.snapshot().value)).hexboard,one);
 while(h.snapshot().canUndo)h.undo();assert.equal(h.snapshot().value.hexboard,null);h.redo();assert.deepEqual(h.snapshot().value.hexboard,one);
 assert.throws(()=>h.editHexboard(null),/HexBoard edit/);
});

test('a change drops what is kept for tunings that are gone',()=>{
 const both=H.withHexLayout(one,'edo12',{steps:12,right:2,upRight:7,shift:0},['tuning','edo12']);assert.deepEqual(Object.keys(both.layouts),['edo12','tuning']);
 assert.deepEqual(H.withHexLayout(both,'tuning',{...compact,shift:30},['tuning']),{layouts:{tuning:{...compact,shift:30}}});
 assert.equal(H.withHexLayout(one,'tuning',null,['tuning']),null);
});
