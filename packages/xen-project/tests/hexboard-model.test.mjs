import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../hexboard-model.mjs';
import * as R from '../tuning-rail-model.mjs';
import {JI_PRESETS,TEMPERAMENT_PRESETS} from '../tuning-rail-model.mjs';
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b),mod=(a,n)=>((a%n)+n)%n,gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const reference=(tuning,period='2/1')=>R.planRail(null,{rootHz:220,period,scale:null,tuning}).context.collection.references[0];
const equal=(divisions,period)=>reference({family:'equal',divisions},period);
const chain=(generator,count,down=0)=>reference({family:'temperament',generator,count,down,mappingKey:''});
const just=(ratios,period)=>reference({family:'just',ratios},period);
const ROOT=1200*Math.log2(220),key=index=>H.HEX_KEYS.find(k=>k.index===index);
const all=[...[5,7,12,17,19,22,24,31,41,53,72].map(n=>equal(n)),equal(13,'3/1'),chain('2^(18/31)',7,1),chain('2^(18/31)',12,3),
 ...TEMPERAMENT_PRESETS.map(p=>chain(p.generator,p.count,p.down)),...JI_PRESETS.map(p=>just(p.ratios,p.period))];

test('there are 133 keys, and each one lies where it does on the board',()=>{
 assert.equal(H.HEX_KEYS.length,133);
 for(const command of [0,20,40,60,80,100,120])assert.equal(key(command),undefined);
 // Around the middle key, 65, from the one to its right and on to the left.
 assert.deepEqual([66,55,54,64,74,75].map(i=>[key(i).right,key(i).up].map(n=>n||0)),[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]);
 // Every other row lies half a key to the right, and all six keys around one are as far away.
 for(const k of H.HEX_KEYS){near(k.x-key(65).x,k.column-5+(k.row%2)/2);near(k.y,(6-k.row)*Math.sqrt(3)/2);}
 for(const i of [66,55,54,64,74,75])near(Math.hypot(key(i).x,key(i).y),1);
});

test('a key plays a step of the tuning, and so do the keys around it',()=>{
 for(const ref of all){
  const t=H.hexTuning(ref),period=R.centsOf(ref.period),cents=ref.members.map(m=>mod(R.centsOf(m.interval),period)).sort((a,b)=>a-b);
  assert.equal(t.size,ref.members.length);t.cents.forEach((c,i)=>near(c,cents[i]));assert.equal(t.layers.length,t.size);
  assert.ok(t.layers.every(n=>[0,1,2,3].includes(n)));
  const at=step=>ROOT+Math.floor(step/t.size)*period+cents[mod(step,t.size)];
  for(const {right,upRight,label} of H.hexLayouts(t))for(const shift of [0,t.size,-3]){
   const b=H.createHexBoard(t,{root:ROOT,right,upRight,shift}),keys=new Map(b.keys.map(k=>[k.index,k]));
   for(const k of b.keys){
    near(k.pitch,at(k.right*right+k.up*upRight+shift));assert.equal(k.step,k.periodIndex*t.size+k.degree);
    assert.equal(k.memberId,t.members[k.degree]);near(b.find(k.pitch).pitch,k.pitch);assert.ok(b.find(k.pitch).keys.includes(k.index));
    const next=keys.get(k.index+1);if(next&&k.column<9)assert.equal(next.step-k.step,right);
   }
   // Each pitch is there once, in order, with every key that plays it.
   assert.deepEqual(b.notes.map(n=>n.step),[...new Set(b.keys.map(k=>k.step))].sort((x,y)=>x-y));
   assert.equal(b.notes.reduce((n,x)=>n+x.keys.length,0),b.keys.length);assert.equal(b.degrees,new Set(b.keys.map(k=>k.degree)).size,label);
  }
 }
});

test('along its rise, pitch goes up evenly on the whole board',()=>{
 for(const n of [12,19,31,53])for(const l of H.hexLayouts(H.hexTuning(equal(n)))){
  const b=H.createHexBoard(H.hexTuning(equal(n)),{root:ROOT,right:l.right,upRight:l.upRight});near(Math.hypot(b.rise.x,b.rise.y),1);
  for(const k of b.keys)near(k.pitch-ROOT,(k.x*b.rise.x+k.y*b.rise.y)*b.rise.cents,1e-6);
 }
 // An uneven tuning keeps close to it: never more than its steps stray from even ones.
 for(const ref of all.slice(12)){
  const t=H.hexTuning(ref),stray=t.cents.map((c,i)=>c-i*t.period/t.size),[least,most]=[Math.min(...stray)-1e-6,Math.max(...stray)+1e-6];
  const {right,upRight}=H.hexLayouts(t)[0],b=H.createHexBoard(t,{root:ROOT,right,upRight});
  for(const k of b.keys){const off=k.pitch-ROOT-(k.x*b.rise.x+k.y*b.rise.y)*b.rise.cents;assert.ok(off>=least&&off<=most);}
 }
});

test('the layouts are the ones they are called',()=>{
 const of=(n,period)=>Object.fromEntries(H.hexLayouts(H.hexTuning(equal(n,period))).map(l=>[l.id,l])),around=l=>H.hexNeighbours(l).map(x=>x.steps);
 // In 12, a tone is 2, a semitone 1, a fifth 7, a fourth 5 and the thirds 4 and 3. From the right, and on to the left.
 const twelve=of(12);
 assert.deepEqual(around(twelve['wicki-hayden']),[2,7,5,-2,-7,-5]);
 // These three are for a board turned to the right, where the key to the left of another is above it.
 const turned=l=>{const [right,upRight,upLeft]=around(l);return {above:-right,aboveRight:upLeft,belowRight:upRight};};
 assert.deepEqual(turned(twelve.bosanquet),{above:1,aboveRight:2,belowRight:1});
 assert.deepEqual(turned(twelve.compact),{above:2,aboveRight:3,belowRight:1});
 assert.deepEqual(turned(twelve['harmonic-table']),{above:7,aboveRight:4,belowRight:-3});
 // In 31, a tone is 5, a semitone 3, a fifth 18 and a fourth 13. 5/4 is 10 steps, with which a table would leave out half.
 const more=of(31);
 assert.deepEqual(around(more['wicki-hayden']),[5,18,13,-5,-18,-13]);
 assert.deepEqual(turned(more.bosanquet),{above:2,aboveRight:5,belowRight:3});
 assert.deepEqual(turned(more.compact),{above:5,aboveRight:8,belowRight:3});
 assert.deepEqual(turned(more['harmonic-table']),{above:18,aboveRight:11,belowRight:-7});
 assert.deepEqual([twelve,more].map(x=>x['harmonic-table'].label),['Harmonic table','Harmonic table 9/7']);
 // 24 has no chain of fifths through all its steps, so rows of tones and fifths would miss its quarter tones.
 assert.equal(of(24)['wicki-hayden'],undefined);
 for(const ref of all)for(const l of H.hexLayouts(H.hexTuning(ref))){
  assert.equal(gcd(l.right,l.upRight),1,l.label+' reaches every step');
  const [a,b,c,d,e,f]=around(l);assert.deepEqual([a+d,b+e,c+f,a+c-b],[0,0,0,0]);
 }
 // In order, the next key in the row is the next step, and none is missing between the lowest and the highest.
 for(const ref of all){
  const t=H.hexTuning(ref),l=H.hexLayouts(t).find(x=>x.id==='in-order'),{notes}=H.createHexBoard(t,{root:ROOT,right:l.right,upRight:l.upRight});assert.equal(l.right,1);
  assert.equal(notes.at(-1).step-notes[0].step,notes.length-1,t.size+' steps');
 }
});

test('the compact layout has every step of these tunings in more than three periods',()=>{
 for(const n of [12,17,19,22,24,31,41,53,72]){
  const t=H.hexTuning(equal(n)),{right,upRight}=H.hexLayouts(t)[0],b=H.createHexBoard(t,{root:ROOT,right,upRight});
  assert.equal(b.degrees,n);assert.ok(b.notes.at(-1).pitch-b.notes[0].pitch>3600,n+' is '+(b.notes.at(-1).pitch-b.notes[0].pitch));
 }
});

test('the naturals are one colour, then the black keys, then what a longer chain of fifths adds',()=>{
 const layers=ref=>H.hexTuning(ref).layers,where=(list,n)=>list.flatMap((x,i)=>x===n?[i]:[]);
 assert.deepEqual(where(layers(equal(12)),0),[0,2,4,5,7,9,11]);assert.deepEqual(where(layers(equal(12)),1),[1,3,6,8,10]);
 // In 31: C D E F G A B, then C♯ E♭ F♯ G♯ B♭, then the rest of nineteen.
 const at=fifths=>mod(fifths*18,31),range=(a,b)=>Array.from({length:b-a+1},(_,i)=>at(a+i)).sort((x,y)=>x-y),more=layers(equal(31));
 assert.deepEqual(where(more,0),range(-1,5));assert.deepEqual([...where(more,0),...where(more,1)].sort((a,b)=>a-b),range(-3,8));
 assert.equal(where(more,2).length,7);assert.equal(where(more,3).length,12);
 // The quarter tones of 24 are one group, and its semitones are those of 12.
 assert.deepEqual(where(layers(equal(24)),2),Array.from({length:12},(_,i)=>2*i+1));assert.deepEqual(where(layers(equal(24)),0),[0,4,8,10,14,18,22]);
 // Twelve notes of meantone from E♭ to G♯ are twelve notes, whichever fifth.
 assert.deepEqual(where(layers(chain('2^(18/31)',12,3)),0),[0,2,4,5,7,9,11]);
 // Ratios go by their highest prime.
 assert.deepEqual(layers(just('1/1 9/8 5/4 3/2 7/4 11/6')),[0,0,1,0,2,3]);
});

test('a tuning without a period has no board',()=>{
 assert.equal(H.hexTuning({...equal(12),period:null}),null);assert.equal(H.hexTuning(null),null);
 const t=H.hexTuning(equal(12));
 for(const bad of [{right:0,upRight:0},{right:1.5,upRight:1},{right:1,upRight:NaN}])assert.throws(()=>H.createHexBoard(t,{root:ROOT,...bad}),/whole numbers/);
 assert.throws(()=>H.createHexBoard(t,{root:NaN,right:1,upRight:2}),/pitch of the root/);
});

test('the board moves to where it reaches the most notes, with the root in the middle if it can',()=>{
 let seed=11;const random=n=>{seed=seed*16807%2147483647;return seed%n;};
 for(const ref of [equal(12),equal(31),chain('2^(18/31)',7,1),just('1/1 9/8 5/4 4/3 3/2 5/3 15/8')])for(const l of H.hexLayouts(H.hexTuning(ref))){
  const t=H.hexTuning(ref),reach=shift=>H.createHexBoard(t,{root:ROOT,right:l.right,upRight:l.upRight,shift});
  for(let round=0;round<3;round++){
   const low=random(60)-90,wide=20+random(120),pitches=Array.from({length:12},()=>{const s=low+random(wide);return ROOT+Math.floor(s/t.size)*t.period+t.cents[mod(s,t.size)];}).filter(p=>p>5000&&p<16000);
   const count=shift=>{const b=reach(shift);return pitches.filter(p=>b.find(p)).length;},counts=new Map();
   for(let shift=-240;shift<=240;shift++)counts.set(shift,count(shift));
   const most=Math.max(...counts.values()),shift=H.bestHexShift(t,{root:ROOT,...l},pitches);
   assert.equal(count(shift),most,l.label);
   if([...counts].some(([s,n])=>n===most&&mod(s,t.size)===0))assert.equal(mod(shift,t.size),0,l.label);
  }
 }
 const t=H.hexTuning(equal(12)),l=H.hexLayouts(t)[0];assert.equal(H.bestHexShift(t,{root:ROOT,...l},[]),0);
 assert.equal(H.bestHexShift(t,{root:ROOT,...l},[ROOT+31]),0,'a pitch between the steps has no key anywhere');
});

test('every pitch of a piece has one key of its own, and never another',()=>{
 const t=H.hexTuning(equal(31)),{right,upRight}=H.hexLayouts(t)[0],at=s=>ROOT+s*1200/31;
 const notes=[[0,0],[0,10],[0,18],[1,13],[1,23],[1,31],[2,18],[2,28],[2,36],[3,0],[3,10],[3,18],[4,400]].map(([start,s])=>({start,pitch:at(s)}));
 const b=H.createHexBoard(t,{root:ROOT,right,upRight,shift:H.bestHexShift(t,{root:ROOT,right,upRight},notes.map(n=>n.pitch))}),f=H.hexFingering(notes,b);
 assert.deepEqual([...f.keys()].sort((x,y)=>x-y),[0,10,13,18,23,28,31,36]);
 for(const [step,index] of f)assert.ok(b.find(at(step)).keys.includes(index));
 assert.deepEqual([...H.hexFingering([...notes].reverse(),b)].sort((x,y)=>x[0]-y[0]),[...f].sort((x,y)=>x[0]-y[0]),'in any order');
 assert.equal(H.hexFingering([{start:0,pitch:at(.5)}],b).size,0);assert.equal(H.hexFingering([],b).size,0);
});

test('the keys chosen are as easy as any others',()=>{
 // Everything a short piece could be played with, weighed on its own terms: a bend, the reach and the way there.
 const turn=(a,b,c)=>(b.right-a.right)*(c.up-a.up)-(b.up-a.up)*(c.right-a.right)!==0;
 const apart=(a,b)=>{const r=b.right-a.right,u=b.up-a.up;return Math.max(Math.abs(r),Math.abs(u),Math.abs(r+u));};
 function effort(piece,keyOf){
  let sum=0,before=key(65),line=[];
  for(const chord of piece){
   const keys=chord.map(keyOf);sum+=apart(before,keys[0]);
   if(chord.length>1){
    for(let i=1;i<keys.length;i++){sum+=apart(keys[i-1],keys[i]);if(i>1&&turn(keys[i-2],keys[i-1],keys[i]))sum+=1.5;}
    sum+=2*Math.max(...keys.flatMap(a=>keys.map(c=>apart(a,c))));line=[];
   }else{if(line.length===2&&turn(line[0],line[1],keys[0]))sum+=1.5;if(line.at(-1)!==keys[0])line=[...line,keys[0]].slice(-2);}
   before=keys[0];
  }
  return sum;
 }
 const pieces=[[[0,4,7],[5,9,12],[7,11,14],[0,4,7]],[[0],[2],[4],[5],[7],[5],[4],[2],[0]],[[0,4,7,11],[2,5,9,12]],[[-5],[0,4,7],[-3],[2,5,9]]];
 for(const n of [12,31])for(const l of H.hexLayouts(H.hexTuning(equal(n))).slice(0,4))for(const piece of pieces){
  const t=H.hexTuning(equal(n)),b=H.createHexBoard(t,{root:ROOT,right:l.right,upRight:l.upRight}),scaled=piece.map(c=>c.map(s=>n===12?s:Math.round(s*31/12)));
  const steps=[...new Set(scaled.flat())].filter(s=>b.find(ROOT+s*1200/n)),choices=steps.map(s=>b.find(ROOT+s*1200/n).keys.map(key));
  if(steps.length<new Set(scaled.flat()).size||choices.reduce((x,c)=>x*c.length,1)>60000)continue;
  let least=Infinity;const pick=new Map();
  (function each(i){if(i===steps.length){least=Math.min(least,effort(scaled,s=>pick.get(s)));return;}for(const k of choices[i]){pick.set(steps[i],k);each(i+1);}})(0);
  const f=H.hexFingering(scaled.flatMap((c,start)=>c.map(s=>({start,pitch:ROOT+s*1200/n}))),b);
  near(effort(scaled,s=>key(f.get(s))),least,.51);
 }
});

// ---- By generators ----------------------------------------------------------------------
const SECOR=700/6,miracle=TEMPERAMENT_PRESETS.find(p=>p.id==='miracle'),scaleOf=({count,down})=>H.hexTuning(chain(miracle.generator,count,down)),blackjack=scaleOf({count:21,down:7});
const layout=(t,id)=>H.hexLayouts(t).find(l=>l.id===id);

test('Miracle begins with the grid of Wilson, and has every step of its scales on the board',()=>{
 const l=layout(blackjack,'wilson');assert.equal(H.hexLayouts(blackjack)[0].id,'wilson');
 // The three directions of his hexagons are 1, 10 and 11 secors. On the turned board the 11 are above.
 assert.deepEqual(H.hexNeighbours(l).map(x=>x.steps),[-11,-10,1,11,10,-1]);
 for(const s of miracle.scales)for(const o of H.hexLayouts(scaleOf(s))){const b=H.createHexBoard(scaleOf(s),{root:ROOT,...o});assert.equal(b.degrees,s.count,s.name+' '+o.label);assert.equal(b.rise===null,o.chain!==undefined);}
 // Without a chain between 1/11 and 1/10 of the period, nothing is different.
 for(const ref of all.filter(r=>r.members.length!==21))assert.ok(H.hexLayouts(H.hexTuning(ref)).every(o=>o.chain===undefined));
});

test('by generators, the keys around one are as many places along the chain as the layout says',()=>{
 for(const s of miracle.scales)for(const o of H.hexLayouts(scaleOf(s)).filter(l=>l.chain!==undefined))for(const shift of [0,s.count,-5]){
  const t=scaleOf(s),b=H.createHexBoard(t,{root:ROOT,...o,shift}),at=new Map(b.keys.map(k=>[k.right+','+k.up,k])),place=k=>t.chain.places[k.degree],near1200=x=>x-1200*Math.round(x/1200);
  if(at.has('0,0'))assert.equal(at.get('0,0').step,shift);
  for(const k of b.keys){
   near(k.pitch,ROOT+Math.floor(k.step/t.size)*1200+t.cents[k.degree]);near(near1200(k.pitch-ROOT-place(k)*SECOR),0);
   for(const [dr,du,n] of [[1,0,o.right],[0,1,o.upRight],[-1,1,o.upRight-o.right]]){
    const next=at.get((k.right+dr)+','+(k.up+du));if(!next)continue;const moved=place(next)-place(k)-n;
    // In one stretch of the chain the interval is that many generators, the short way. At its ends the chain begins again.
    if(!moved)near(next.pitch-k.pitch,near1200(n*SECOR));else assert.ok(moved%s.count===0,s.name+' '+moved);
   }
  }
 }
});

test('the next stretch of the chain is as many octaves higher as the layout says',()=>{
 for(const c of [0,1,-1,2]){
  // Two keys up in Wilson's grid, and one to the right, are 21 secors: the same note of Blackjack.
  const {right,upRight}=layout(blackjack,'wilson'),b=H.createHexBoard(blackjack,{root:ROOT,right,upRight,chain:c}),at=new Map(b.keys.map(k=>[k.right+','+k.up,k]));let seen=0;
  for(const k of b.keys){const next=at.get((k.right-1)+','+(k.up-1));if(!next)continue;seen++;assert.equal(next.degree,k.degree);near(next.pitch-k.pitch,c*1200);}
  assert.ok(seen>60);
 }
});

test('the layouts of Miracle that are called Compact and Bosanquet have their tones where the others do',()=>{
 const around=id=>{const l=layout(blackjack,id),[right,upRight,upLeft]=H.hexNeighbours(l).map(x=>{const c=x.steps*SECOR;return Math.round(c-1200*Math.round(c/1200));});return {above:-right,aboveRight:upLeft,belowRight:upRight};};
 // 9/8 is 200 cents here, 16/15 is 117 and 6/5 is 317. 7/6 is 267, and 150 lies between it and 16/15.
 assert.deepEqual(around('compact'),{above:200,aboveRight:317,belowRight:117});assert.deepEqual(around('bosanquet'),{above:150,aboveRight:267,belowRight:117});
});

test('a board by generators also moves to where it reaches the most notes',()=>{
 const l=layout(blackjack,'wilson'),reach=shift=>H.createHexBoard(blackjack,{root:ROOT,...l,shift}),at=s=>ROOT+Math.floor(s/21)*1200+blackjack.cents[mod(s,21)];
 for(const low of [-60,-21,30]){const pitches=Array.from({length:12},(_,i)=>at(low+i*3)),shift=H.bestHexShift(blackjack,{root:ROOT,...l},pitches),count=s=>{const b=reach(s);return pitches.filter(p=>b.find(p)).length;};
  for(let s=low-20;s<low+56;s++)assert.ok(count(s)<=count(shift));}
 assert.equal(H.bestHexShift(blackjack,{root:ROOT,...l},[]),0);
 assert.throws(()=>H.createHexBoard(H.hexTuning(equal(21)),{root:ROOT,...l}),/chain of generators/);
});

test('the shapes of a chord are all the ways to play it within reach, each once',()=>{
 for(const [id,reach] of [['wilson',7],['compact',5]])for(const places of [[0,-7,6],[0,-7,6,-2]]){
  const b=H.createHexBoard(blackjack,{root:ROOT,...layout(blackjack,id)}),degrees=places.map(x=>blackjack.chain.places.indexOf(x)),shapes=H.hexChordShapes(b,degrees,{reach,most:9999}),byIndex=new Map(b.keys.map(k=>[k.index,k]));
  const far=(a,c)=>{const r=c.right-a.right,u=c.up-a.up;return Math.max(Math.abs(r),Math.abs(u),Math.abs(r+u));},found=new Set();
  for(const s of shapes)for(const place of s.places){
   const keys=place.map(i=>byIndex.get(i));keys.forEach((k,i)=>assert.equal(k.degree,degrees[i]));assert.equal(s.low,keys.reduce((m,k,i)=>k.pitch<keys[m].pitch?i:m,0));
   assert.deepEqual(keys.map(k=>[k.right-keys[0].right,k.up-keys[0].up]),s.keys.map(i=>byIndex.get(i)).map((k,_,all)=>[k.right-all[0].right,k.up-all[0].up]));assert.ok(!found.has(place.join()));found.add(place.join());
  }
  let want=0;(function each(i,keys){if(i===degrees.length){want++;assert.ok(found.has(keys.map(k=>k.index).join()));return;}for(const k of b.keys)if(k.degree===degrees[i]&&keys.every(o=>far(o,k)<=reach&&Math.abs(o.pitch-k.pitch)<=2700))each(i+1,[...keys,k]);})(0,[]);
  assert.equal(found.size,want);assert.ok(want>10);assert.equal(H.hexChordShapes(b,degrees,{reach,most:3}).length,3);
 }
});
