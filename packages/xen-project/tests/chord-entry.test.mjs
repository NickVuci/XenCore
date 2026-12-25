import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as music from '../../xen-music/index.mjs';
import {readFileSync} from 'node:fs';
import * as p from '../index.mjs';
import {createTempoMap} from '../../xen-rhythm/index.mjs';

// Cents worked out apart from this library: 5/4 is 386.3137, 6/5 315.6413, 7/6 266.8709, 3/2 701.9550, 7/4 968.8259,
// 15/8 1088.2687, 11/8 551.3179.
const close=(got,want,tol=.001)=>{assert.equal(got.length,want.length,got.join(' '));got.forEach((x,i)=>assert.ok(Math.abs(x-want[i])<tol,got.join(' ')+' is not '+want.join(' ')));};
const A=1200*Math.log2(220),step=1200/31;
/** 31 equal steps from 220 Hz, as `host.snap` gives them. */
const edo31=(pitch,min,max)=>{const at=A+Math.round((pitch-A)/step)*step;const inside=at<min-1e-9?at+step:at>max+1e-9?at-step:at;return {pitch:inside};};
const steps=pitches=>pitches.map(x=>Math.round((x-pitches[0])/step));

test('a chord is read as whole numbers from its first one, and ratios from the root',()=>{
 close(p.chordCents('4:5:6'),[0,386.3137,701.955]);close(p.chordCents('10:12:15'),[0,315.6413,701.955]);
 close(p.chordCents('4:5:6:15/8'),[0,386.3137,701.955,1088.2687]);close(p.chordCents('6:7:9:7/4'),[0,266.8709,701.955,968.8259]);
 for(const bad of ['','4:5:',':4','4-5-6','4/1:5','0:1','4:5/0','4:x',null,'4:5:6 ','4:1000000'])assert.throws(()=>p.chordCents(bad),RangeError,String(bad));
});
test('every chord to choose from can be read, has a name of its own, and rises from its root',()=>{
 const names=p.CHORD_KINDS.flatMap(k=>k.chords.map(c=>c.name));assert.equal(new Set(names).size,names.length);assert.equal(names.length,24);
 for(const name of names){const c=p.chordCents(name);assert.equal(c[0],0,name);assert.ok(c.every((x,i)=>!i||x>c[i-1]),name);}
});
test('a chord takes the nearest steps of a tuning, or is just without one',()=>{
 close(p.chordPitches(A,p.chordCents('4:5:6')),[A,A+386.3137,A+701.955]);
 // Known steps of 31edo: 4:5:6 is 0 10 18, 10:12:15 0 8 18, 6:7:9 0 7 18, and 7/4 is 25.
 for(const [name,want] of [['4:5:6',[0,10,18]],['10:12:15',[0,8,18]],['6:7:9',[0,7,18]],['4:5:6:7',[0,10,18,25]],['4:5:6:15/8',[0,10,18,28]]])assert.deepEqual(steps(p.chordPitches(A,p.chordCents(name),edo31)),want,name);
 // Two notes that fall on one step are one note. A note out of range is left out.
 assert.deepEqual(steps(p.chordPitches(A,[0,386,390],edo31)),[0,10]);
 close(p.chordPitches(p.MAX_PITCH-400,[0,386,702]),[p.MAX_PITCH-400,p.MAX_PITCH-14]);
 // A root beside the steps keeps its own pitch.
 assert.equal(p.chordPitches(A+7,[0,702],edo31)[0],A+7);
});
test('pitches are named when they are one of the chords in that tuning',()=>{
 const at=(name,snap)=>p.nameChord(p.chordPitches(A,p.chordCents(name),snap),snap);
 for(const k of p.CHORD_KINDS)for(const c of k.chords){assert.deepEqual(at(c.name),{kind:k.id,name:c.name,label:c.label});}
 assert.equal(at('6:7:9',edo31).name,'6:7:9');assert.equal(p.nameChord([A,A+100]),null);assert.equal(p.nameChord([]),null);
});
test('a note goes in and out of a chord, and the root stays',()=>{
 const major=p.chordCents('4:5:6'),more=p.toggleChordNote(A,major,551.3179,edo31);close(more,[0,386.3137,551.3179,701.955]);
 close(p.toggleChordNote(A,more,551.3179,edo31),[0,386.3137,701.955]);
 close(p.toggleChordNote(A,major,390,edo31),[0,701.955]);   // the same step of 31edo as 5/4
 close(p.toggleChordNote(A,major,390),[0,386.3137,390,701.955]);
 close(p.toggleChordNote(A,major,0),[0,386.3137,701.955]);
});
test('of intervals that are one step, the nearest is on',()=>{
 const on=(name,snap)=>p.chordIntervals(A,p.chordCents(name),snap).filter(i=>i.on).map(i=>i.ratio);
 assert.deepEqual(on('4:5:6',edo31),['5/4','3/2']);assert.deepEqual(on('4:5:6:7',edo31),['5/4','3/2','7/4']);
 // In 12edo 5/4 and 9/7 are both 4 steps: 400 is 13.7 cents from 5/4 and 35.1 from 9/7. 7/5 and 11/8 are both 6.
 const edo12=x=>({pitch:A+Math.round((x-A)/100)*100});assert.deepEqual(on('4:5:6',edo12),['5/4','3/2']);
 assert.deepEqual(p.chordIntervals(A,[0,600],edo12).filter(i=>i.on).map(i=>i.ratio),['7/5']);
});
test('the steps over a root go up to the period',()=>{
 const s=p.stepsOver(A,1200,edo31);assert.equal(s.length,31);close(s.slice(0,3),[0,step,2*step],1e-6);
 assert.deepEqual(p.stepsOver(A,1200),[0,100,200,300,400,500,600,700,800,900,1000,1100]);
 assert.equal(p.stepsOver(A,1901.955,edo31).length,50);assert.throws(()=>p.stepsOver(A,0),RangeError);
});

const note=(id,start,cents,more={})=>music.createSecondsEvent({id,start,duration:.5,amplitude:.2,pitchCurve:[{offsetSeconds:0,pitch:A+cents},{offsetSeconds:.5,pitch:A+cents+10}],...more});
const open=(events,rest={})=>p.createPitchWorkstationSession(p.createPitchDocument({project:music.createPitchContourProject({events,...rest.project}),...rest.doc}));
const now=h=>h.snapshot().realized.events.map(e=>[e.id,e.start,...e.pitchCurve.map(k=>Math.round(k.pitch-A))]);
const put=(h,ids,cents,newIds,options)=>{const plan=h.prepare({kind:'chord',ids,pitches:cents.map(c=>A+c),newIds});h.commit(plan,'Chord',options);return plan.details.ids;};

test('the notes of a chord start and end together',()=>{
 const h=open([note('a',0,0),note('b',0,700),note('c',0,400),note('long',0,900,{duration:1,pitchCurve:[{offsetSeconds:0,pitch:A}]}),note('d',1,0)]),e=h.snapshot().realized.events;
 assert.deepEqual(p.chordOf(e,'b').map(x=>x.id),['a','c','b']);assert.deepEqual(p.chordOf(e,'d').map(x=>x.id),['d']);assert.deepEqual(p.chordOf(e,'none'),[]);
});
test('one note becomes a chord, keeps its shape in time, and is one step to undo',()=>{
 const h=open([note('a',1,0),note('z',3,50)]);assert.deepEqual(put(h,['a'],[0,386,702],['b','c','spare']),['a','b','c']);
 assert.deepEqual(now(h),[['a',1,0,10],['z',3,50,60],['b',1,386,396],['c',1,702,712]]);
 h.undo();assert.deepEqual(now(h),[['a',1,0,10],['z',3,50,60]]);h.redo();assert.equal(now(h).length,4);
});
test('drawing the first note and adding the others is one step with join',()=>{
 const h=open([]);h.commit(h.prepare({kind:'draw',event:note('a',0,0)}),'Draw');put(h,['a'],[0,300],['b'],{join:true});assert.equal(now(h).length,2);h.undo();assert.equal(now(h).length,0);
});
test('another chord moves only the notes that differ, adds what is missing and drops what is left over',()=>{
 const h=open([note('a',0,0),note('b',0,386),note('c',0,702)]);
 assert.deepEqual(put(h,['a','b','c'],[0,267,702],[]),['a','b','c']);assert.deepEqual(now(h).map(x=>x[2]),[0,267,702]);
 assert.deepEqual(put(h,['a','b','c'],[0,267,551,702],['d']),['a','b','d','c']);
 assert.deepEqual(put(h,['a','b','d','c'],[0,702],[]),['a','c']);assert.deepEqual(now(h),[['a',0,0,10],['c',0,702,712]]);
 const same=h.prepare({kind:'chord',ids:['a','c'],pitches:[A,A+702],newIds:[]});assert.equal(h.commit(same,'Same'),false);
});
test('new notes are in beats and on the track of the first one',()=>{
 const beats=id=>music.createBeatEvent({anchor:'beats',id,startBeat:'1/3',durationBeats:'1/2',amplitude:.3,pitchCurve:[{offsetBeats:'0/1',pitch:A}]});
 const h=open([beats('a'),note('x',0,0)],{project:{tempoMap:createTempoMap({points:[{beat:0,bpm:120,interpolation:'step'}]})}});
 h.editTracks(()=>[{id:'one',name:'One'},{id:'two',name:'Two',events:['a']}]);
 let asked=0;h.onNewEvents(()=>{asked++;return null;});put(h,['a'],[0,386],['b']);assert.equal(asked,0);
 const doc=h.snapshot().value,b=doc.project.events.find(e=>e.id==='b');assert.equal(b.startBeat,'1/3');assert.equal(b.durationBeats,'1/2');assert.equal(b.amplitude,.3);
 assert.equal(p.trackOf(doc.tracks,'b').id,'two');assert.equal(p.trackOf(doc.tracks,'x').id,'one');
 assert.equal(p.encodePitchDocument(p.decodePitchDocument(p.encodePitchDocument(doc))),p.encodePitchDocument(doc));
});
test('new notes take the sound of the first one, and a note bound to a degree stays bound',()=>{
 const doc=p.decodePitchDocument(readFileSync(new URL('./fixtures/bass-and-chords.json',import.meta.url),'utf8')),h=p.createPitchWorkstationSession(doc);
 const id=Object.keys(doc.sound.events)[0],root=h.snapshot().realized.events.find(e=>e.id===id).pitchCurve[0].pitch;
 const bound=doc.project.events.find(e=>p.nativeEventId(e)===id);assert.ok(music.isPitchAnchoredContour(bound));
 h.commit(h.prepare({kind:'chord',ids:[id],pitches:[root,root+300],newIds:['new']}),'Chord');
 const after=h.snapshot().value;assert.deepEqual(after.sound.events.new,doc.sound.events[id]);assert.equal(after.project.events.find(e=>p.nativeEventId(e)===id),bound);
 assert.equal(p.trackOf(after.tracks,'new').id,p.trackOf(after.tracks,id).id);
 const added=h.snapshot().realized.events.find(e=>e.id==='new');assert.ok(Math.abs(added.pitchCurve[0].pitch-root-300)<1e-6);
});
test('a chord that cannot be made is refused whole',()=>{
 const h=open([note('a',0,0)]),before=h.snapshot().value;
 for(const command of [{ids:['a'],pitches:[A,A+1],newIds:[]},{ids:['a'],pitches:[],newIds:[]},{ids:['a'],pitches:[A,A],newIds:['b']},{ids:['no'],pitches:[A],newIds:[]},{ids:['a'],pitches:[A,NaN],newIds:['b']},{ids:['a'],pitches:[A,p.MAX_PITCH+1],newIds:['b']},{ids:['a'],pitches:[A,A+1],newIds:['a']},{ids:['a'],pitches:[A,A+1,A+2],newIds:['b','b']}])assert.throws(()=>h.prepare({kind:'chord',...command}),undefined,JSON.stringify(command));
 assert.equal(h.snapshot().value,before);
});
