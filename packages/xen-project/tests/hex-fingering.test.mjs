import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../index.mjs';
const ROOT=1200*Math.log2(220),KEYS=new Map(p.HEX_KEYS.map(k=>[k.index,k]));
const reference=tuning=>p.planRail(null,{rootHz:220,period:'2/1',scale:null,tuning}).context.collection.references[0];
const equal=n=>p.hexTuning(reference({family:'equal',divisions:n})),blackjack=p.hexTuning(reference({family:'temperament',generator:'2^(7/72)',count:21,down:10,mappingKey:'miracle11'}));
const boardOf=(tuning,l,pitches=[])=>{const own={root:ROOT,right:l.right,upRight:l.upRight,...(l.chain===undefined?{}:{chain:l.chain})};return p.createHexBoard(tuning,{...own,shift:p.bestHexShift(tuning,own,pitches)});};
const apart=(a,b)=>{const r=b.right-a.right,u=b.up-a.up;return Math.max(Math.abs(r),Math.abs(u),Math.abs(r+u));},bends=(a,b,c)=>(b.right-a.right)*(c.up-a.up)-(b.up-a.up)*(c.right-a.right)!==0;
/** Notes of voices, from low to high, each a list of [step of `n`, length], one after another. */
const voices=(n,list)=>list.flatMap((v,voice)=>{let start=0;return v.map(([s,duration])=>{const note={start,duration,pitch:ROOT+s*1200/n,step:s,voice};start+=duration;return note;});});

test('a pitch has one key in a voice for the whole piece, whatever the order of the notes',()=>{
 const t=equal(31),[l]=p.hexLayouts(t),at=s=>ROOT+s*1200/31;
 const notes=[[0,0],[0,10],[0,18],[1,13],[1,23],[1,31],[2,18],[2,28],[2,36],[3,0],[3,10],[3,18],[4,400]].map(([start,s])=>({start,pitch:at(s)})),b=boardOf(t,l,notes.map(n=>n.pitch)),{keys,voices:own}=p.hexFingering(notes,b);
 assert.deepEqual([...keys.keys()].sort((x,y)=>x-y),[0,10,13,18,23,28,31,36]);for(const [step,index] of keys)assert.ok(b.find(at(step)).keys.includes(index));
 assert.deepEqual([...own.keys()],[null],'without a voice they are one');assert.deepEqual(new Map([...own.get(null)].sort()),new Map([...keys].sort()));
 const two=notes.map((n,i)=>({...n,duration:1,voice:'ab'[i%2]})),sorted=f=>[...f.voices].sort().map(([v,m])=>[v,[...m].sort((x,y)=>x[0]-y[0])]);assert.deepEqual(sorted(p.hexFingering([...two].reverse(),b)),sorted(p.hexFingering(two,b)));
 assert.equal(p.hexFingering([{start:0,pitch:at(.5)}],b).keys.size,0);assert.deepEqual(p.hexFingering([],b),{keys:new Map(),voices:new Map(),effort:0});
});

test('two voices of a piece in Blackjack go along the rows, with the left hand on the left',()=>{
 // From "What Blackjack can do", as Nick had it on the Bosanquet layout: 3 2 1 0 9 8 7 7^ 6 5 under 6^ 5^ 4^ 5^ 6^ 5^ 4^ 4 3^ 5.
 const notes=voices(72,[[[21,1],[14,2],[7,2],[0,1],[-9,1],[-16,2],[-23,2],[-21,2],[-30,2],[-37,1]],[[44,2],[37,2],[30,1],[37,1],[44,2],[37,2],[30,2],[28,2],[23,1],[35,1]]]);
 for(const l of p.hexLayouts(blackjack).filter(l=>l.id!=='in-order')){
  const b=boardOf(blackjack,l,notes.map(n=>n.pitch)),f=p.hexFingering(notes,b,{quarters:1}),keys=[0,1].map(v=>notes.filter(n=>n.voice===v).map(n=>KEYS.get(f.voices.get(v).get(b.find(n.pitch).step))));
  // A secor is always the next key, in the same direction.
  const steps=[0,1].flatMap(v=>{const own=notes.filter(n=>n.voice===v);return own.slice(1).flatMap((n,i)=>Math.abs(n.step-own[i].step)===7?[[n.step-own[i].step,keys[v][i],keys[v][i+1]]]:[]);});assert.equal(steps.length,12);
  const ways=new Set(steps.map(([up,a,c])=>up>0?[c.right-a.right,c.up-a.up].join():[a.right-c.right,a.up-c.up].join()));assert.equal(ways.size,1,l.id);assert.ok(steps.every(([,a,c])=>apart(a,c)===1));
  if(l.id==='bosanquet'){
   assert.deepEqual(keys[0].map(k=>k.right+' '+k.up),['0 3','0 2','0 1','0 0','1 0','1 -1','1 -2','0 -3','1 -3','1 -4'],'two rows');
   for(const own of keys)for(let i=1;i<own.length;i++)assert.ok(apart(own[i-1],own[i])<=2);
   // Turned a quarter to the right, what is up on the board is to the right of the player.
   assert.ok(Math.max(...keys[0].map(k=>k.y))<Math.min(...keys[1].map(k=>k.y))+1);
  }
 }
});

test('nothing is easier than the keys that are chosen',()=>{
 // Every way to play some short pieces, weighed on its own terms. `piece` has voices of moments, each a list of steps.
 const x=k=>k.y;let tried=0;
 function effort(piece,keyOf){
  let sum=0;const lines=piece.map((v,i)=>({i,height:v.flat().reduce((a,b)=>a+b,0)/v.flat().length})).sort((a,b)=>a.height-b.height).map(l=>l.i),right=v=>piece.length===1||lines.indexOf(v)>=Math.floor(piece.length/2);
  piece.forEach((v,i)=>{
   let before=null,earlier=null,line=[];
   for(const chord of v){
    const ks=chord.map(s=>keyOf(i,s));if(before)sum+=apart(before,ks[0]);if(earlier)sum+=.5*apart(earlier,ks[0]);
    if(ks.length>1){for(let j=1;j<ks.length;j++){sum+=apart(ks[j-1],ks[j]);if(j>1&&bends(ks[j-2],ks[j-1],ks[j]))sum+=1.5;}sum+=2*Math.max(...ks.flatMap(a=>ks.map(c=>apart(a,c))));line=[];}
    else{if(line.length===2&&bends(line[0],line[1],ks[0]))sum+=1.5;if(line.at(-1)!==ks[0])line=[...line,ks[0]].slice(-2);}
    if(before!==ks[0]){earlier=before;before=ks[0];}
   }
  });
  for(let m=0;m<piece[0].length;m++)for(let a=0;a<piece.length;a++)for(let c=a+1;c<piece.length;c++)for(const s of piece[a][m])for(const u of piece[c][m]){
   const [lo,hi]=lines.indexOf(a)<lines.indexOf(c)?[keyOf(a,s),keyOf(c,u)]:[keyOf(c,u),keyOf(a,s)],far=apart(lo,hi);
   sum+=right(a)===right(c)?.4*far+1.5*Math.max(0,far-6):.03*far+.3*Math.max(0,x(lo)-x(hi)+1);
  }
  const all=new Map();piece.forEach((v,i)=>{for(const s of new Set(v.flat()))all.set(s,[...all.get(s)??[],keyOf(i,s)]);});for(const ks of all.values())for(let i=0;i<ks.length;i++)for(let j=0;j<i;j++)if(ks[i]!==ks[j])sum+=1;
  return sum;
 }
 const pieces=[[[[0,4,7],[5,9,12],[7,11,14],[0,4,7]]],[[[0],[2],[4],[5],[7],[5],[4],[2],[0]]],[[[0,4,7,11],[2,5,9,12]]],[[[-5],[0,4,7],[-3],[2,5,9]]],[[[0],[2],[4],[2],[0]],[[7],[5],[4],[7],[9]]],[[[0],[-1],[0]],[[4],[2],[4]],[[7],[7],[12]]]];
 for(const n of [12,31])for(const l of p.hexLayouts(equal(n)).slice(0,4))for(const base of pieces){
  const piece=base.map(v=>v.map(c=>c.map(s=>n===12?s:Math.round(s*31/12)))),b=boardOf(equal(n),l),slots=piece.flatMap((v,i)=>[...new Set(v.flat())].map(s=>[i,s])),choices=slots.map(([,s])=>(b.find(ROOT+s*1200/n)?.keys??[]).map(i=>KEYS.get(i)));
  if(choices.some(c=>!c.length)||choices.reduce((a,c)=>a*c.length,1)>150000)continue;
  let least=Infinity;const pick=new Map();(function each(i){if(i===slots.length){least=Math.min(least,effort(piece,(v,s)=>pick.get(v+' '+s)));return;}for(const k of choices[i]){pick.set(slots[i].join(' '),k);each(i+1);}})(0);
  const f=p.hexFingering(piece.flatMap((v,voice)=>v.flatMap((c,start)=>c.map(s=>({start,duration:.9,voice,pitch:ROOT+s*1200/n})))),b,{quarters:1}),mine=effort(piece,(v,s)=>KEYS.get(f.voices.get(v).get(b.find(ROOT+s*1200/n).step)));
  assert.ok(mine<=least+.02,l.id+' of '+n+' '+JSON.stringify(base)+': '+mine+' over '+least);tried++;
 }
 assert.ok(tried>=30,String(tried));
});

test('lines that overlap in one track are followed one by one',()=>{
 // The two voices of an old song, a held note under a moving one, all on one track, are as easy as on two.
 const t=equal(12),l=p.hexLayouts(t).find(x=>x.id==='bosanquet'),two=voices(12,[[[-12,2],[-10,2],[-8,2],[-7,2]],[[4,1],[5,1],[7,1],[5,1],[4,1],[2,1],[0,2]]]),b=boardOf(t,l,two.map(n=>n.pitch));
 const a=p.hexFingering(two,b,{quarters:1}),one=p.hexFingering(two.map(({voice:_,...n})=>n),b,{quarters:1});assert.deepEqual([...one.keys].sort((x,y)=>x[0]-y[0]),[...a.keys].sort((x,y)=>x[0]-y[0]));
});

test('two voices can have a pitch on keys of their own, and it is asked for by voice',()=>{
 const t=equal(12),l=p.hexLayouts(t).find(x=>x.id==='bosanquet'),scale=[0,2,4,5,7,9,11,12],notes=voices(12,[scale.map(s=>[s-12,1]).concat(scale.map(s=>[s,1])),[...[...scale].reverse().map(s=>[s,1]),...scale.map(s=>[s,1])]]),b=boardOf(t,l,notes.map(n=>n.pitch)),f=p.hexFingering(notes,b,{quarters:1});
 for(const n of notes){const {step,keys}=b.find(n.pitch);assert.ok(keys.includes(f.voices.get(n.voice).get(step)));assert.ok([...f.voices.values()].some(m=>m.get(step)===f.keys.get(step)));}
});

test('the board begins in the octave where a piece is easiest',()=>{
 // 4:5:6 on the root and a secor above, over a bass. In one octave 6 and 7 are at two ends of the board, in another side by side.
 const chords=[[-72,23,42],[-65,30,49],[-72,23,42]],notes=voices(72,[0,1,2].map(v=>chords.map(c=>[c[v],1]))),[l]=p.hexLayouts(blackjack),own={root:ROOT,right:l.right,upRight:l.upRight,chain:l.chain},turned={quarters:1};
 const near=p.bestHexShift(blackjack,own,notes.map(n=>n.pitch)),shift=p.easiestHexShift(blackjack,own,notes,turned);assert.notEqual(shift,near);assert.ok(Number.isInteger((shift-near)/21));
 const at=s=>{const b=p.createHexBoard(blackjack,{...own,shift:s}),f=p.hexFingering(notes,b,turned);return {b,f,there:notes.filter(n=>b.find(n.pitch)).length};},best=at(shift);
 assert.equal(best.there,9);for(const by of [-2,-1,0,1,2]){const o=at(near+21*by);assert.ok(o.there<9||o.b.keys.length<best.b.keys.length||o.f.effort>=best.f.effort);}assert.equal(best.b.keys.length,133,'every key sounds');
 for(const v of [0,1,2]){const [a,c]=notes.filter(n=>n.voice===v).map(n=>KEYS.get(best.f.voices.get(v).get(best.b.find(n.pitch).step)));assert.equal(apart(a,c),1);}
 // Without much to gain, and without notes, it stays where bestHexShift has it.
 assert.equal(p.easiestHexShift(blackjack,own,[],turned),p.bestHexShift(blackjack,own,[]));const t=equal(12),k=p.hexLayouts(t)[0],simple=voices(12,[[[0,1],[2,1],[4,1]]]),there={root:ROOT,right:k.right,upRight:k.upRight};assert.equal(p.easiestHexShift(t,there,simple),p.bestHexShift(t,there,simple.map(n=>n.pitch)));
});
