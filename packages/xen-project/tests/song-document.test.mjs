// Optional `song` section: the title, and the tuning and rhythm that tracks go by without their own.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as music from '../../xen-music/index.mjs';
import * as r from '../../xen-rhythm/index.mjs';
import {createPitchDocument,encodePitchDocument,decodePitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
import {planRail} from '../tuning-rail-model.mjs';
import {planAddLane} from '../rhythm-lanes-model.mjs';
import {trackRootHz,withTrackChange} from '../tracks-document.mjs';
import * as S from '../song-document.mjs';

const {context}=planRail(null,{rootHz:220,period:'2/1',scale:null,tuning:{family:'equal',divisions:31}});
const note=(id,start,pitch=9000)=>music.createSecondsEvent({id,start,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch}]});
const doc=(song=null,more={})=>createPitchDocument({project:music.createPitchContourProject({context,tempoMap:r.createConstantTempoMap(120),events:[note('e',.5)]}),song,...more});
const one={title:'Nocturne',tuning:'tuning',rhythm:'main'};

test('a project without a title or defaults is written as it always was',()=>{
 const text=encodePitchDocument(doc());assert.equal(Object.hasOwn(JSON.parse(text),'song'),false);
 for(const nothing of [null,undefined,{},{title:null,tuning:null,rhythm:null}])assert.equal(encodePitchDocument(doc(nothing)),text);
 const samples=new URL('../samples/',import.meta.url),names=readdirSync(samples).filter(n=>n.endsWith('.json')&&n!=='index.json');assert.equal(names.length,25);
 for(const name of names){const file=readFileSync(new URL(name,samples),'utf8').trimEnd(),read=decodePitchDocument(file);assert.equal(read.song,null,name);assert.equal(encodePitchDocument(read),file,name);}
});

test('it comes back as it was saved, in one form',()=>{
 const text=encodePitchDocument(doc({rhythm:'main',title:'Nocturne',tuning:'tuning'}));
 assert.ok(text.endsWith('"song":{"title":"Nocturne","tuning":"tuning","rhythm":"main"}}'));
 const again=decodePitchDocument(text);assert.equal(encodePitchDocument(again),text);assert.deepEqual(again.song,one);assert.ok(Object.isFrozen(again.song));
 assert.deepEqual(decodePitchDocument(encodePitchDocument(doc({title:'Élégie 7♯'}))).song,{title:'Élégie 7♯'});
});

test('anything else in it is refused, with its place',()=>{
 for(const [bad,where] of [[{title:''},/title/],[{title:'  '},/title/],[{title:7},/title/],[{title:'a\nb'},/title/],[{title:'x'.repeat(121)},/title/],[{tuning:''},/tuning/],[{tuning:31},/tuning/],
  [{rhythm:'x'.repeat(129)},/rhythm/],[{rhythm:['main']},/rhythm/],[{key:'C'},/song/],[{instrument:'i1'},/song/],[[],/song/],[7,/song/],['Nocturne',/song/]])
  assert.throws(()=>doc(bad),where,JSON.stringify(bad));
 assert.equal(doc({title:'x'.repeat(120)}).song.title.length,120);
});

test('one setting changes at a time, and nothing takes it away',()=>{
 let song=S.withSongChange(null,'title','  Nocturne ');assert.deepEqual(song,{title:'Nocturne'});
 song=S.withSongChange(song,'tuning','edo19');assert.deepEqual(song,{title:'Nocturne',tuning:'edo19'});
 for(const nothing of [null,undefined,'','  '])assert.deepEqual(S.withSongChange(song,'title',nothing),{tuning:'edo19'});
 assert.equal(S.withSongChange({title:'a'},'title',''),null);assert.equal(S.withSongChange(null,'title','x'.repeat(300)).title.length,S.SONG_LIMITS.title);
 assert.throws(()=>S.withSongChange(null,'instrument','i1'),/Unknown/);
});

test('a track goes by its own settings, else the song\'s, and by none that are gone',()=>{
 const plan=planAddLane(doc(),{kind:'signature',beats:4,denominator:4}),grids=plan.command.rhythm,id=plan.gridId,with_=song=>doc(song,{rhythm:grids});
 assert.deepEqual(S.trackSettings(with_(null),{id:'t1'}),{tuning:null,rhythm:null});
 assert.deepEqual(S.trackSettings(with_({tuning:'tuning',rhythm:id}),{id:'t1'}),{tuning:'tuning',rhythm:id});
 assert.deepEqual(S.trackSettings(with_({tuning:'gone',rhythm:'gone'}),{id:'t1',tuning:'tuning'}),{tuning:'tuning',rhythm:null});
 assert.deepEqual(S.trackSettings(with_({tuning:'tuning'}),{id:'t1',tuning:'gone',rhythm:id}),{tuning:'tuning',rhythm:id});
 assert.deepEqual(S.trackSettings(createPitchDocument({project:music.createPitchContourProject({context:null,tempoMap:null,events:[]}),song:one}),{id:'t1',tuning:'tuning'}),{tuning:null,rhythm:null});
});

test('pitches are counted from the root of the song\'s tuning on a track without its own',()=>{
 const other=planRail(null,{rootHz:330,period:'2/1',scale:null,tuning:{family:'equal',divisions:19}}).context.collection.references[0];
 const two={...context,collection:{...context.collection,references:[...context.collection.references,{...other,id:'edo19'}]}};
 const root=(song,track={})=>trackRootHz({project:{context:two},rhythm:null,song,tracks:[{id:'t1',name:'Track 1',...track}]},'t1');
 assert.equal(root(null),220);assert.equal(root({tuning:'edo19'}),330);assert.equal(root({tuning:'edo19'},{tuning:'tuning'}),220);assert.equal(root({tuning:'edo19'},{rootHz:111}),111);assert.equal(root({tuning:'gone'}),220);
});

test('one step to undo, and every other edit leaves it alone',()=>{
 const h=createPitchWorkstationSession(doc()),{project}=h.snapshot().value,set=(field,value)=>song=>S.withSongChange(song,field,value);
 assert.equal(h.editSong(set('title','Nocturne'),'Name the song'),true);assert.equal(h.snapshot().undoLabel,'Name the song');assert.equal(h.snapshot().dirty,true);
 assert.equal(h.snapshot().value.project,project,'no note has changed');assert.equal(h.editSong(set('title','Nocturne')),false,'the same again is no edit');
 h.editSong(set('tuning','tuning'));h.editSong(set('rhythm','main'));
 h.commit(h.prepare({kind:'draw',event:note('n',2)}),'Draw');h.commit(h.prepare({kind:'tempo',tempoMap:r.createConstantTempoMap(90)}),'Tempo');h.commit(h.prepare({kind:'delete',ids:['e']}),'Delete');
 h.editGuides(()=>({grid:true}));h.editTracks(t=>withTrackChange(t,{kind:'add'}));h.editSound(s=>s);h.editHexboard(()=>({layouts:{tuning:{steps:31,right:-5,upRight:3,shift:-1}}}));
 assert.deepEqual(h.snapshot().value.song,one);assert.deepEqual(decodePitchDocument(encodePitchDocument(h.snapshot().value)).song,one);
 while(h.snapshot().canUndo)h.undo();assert.equal(h.snapshot().value.song,null);h.redo();assert.deepEqual(h.snapshot().value.song,{title:'Nocturne'});
 assert.throws(()=>h.editSong(null),/song edit/);
});
