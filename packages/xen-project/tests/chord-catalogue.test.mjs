import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../index.mjs';
const miracle=p.TEMPERAMENT_PRESETS.find(x=>x.id==='miracle');
const reference=(tuning,period='2/1')=>p.planRail(null,{rootHz:220,period,scale:null,tuning}).context.collection.references[0];
const chain=(count,down,generator=miracle.generator,mappingKey='miracle11')=>reference({family:'temperament',generator,count,down,mappingKey});
const blackjack=p.chordCatalogue(chain(21,7)),chord=id=>blackjack.byId.get(id),named=name=>blackjack.chords.find(c=>c.name===name);

// The chords again, from nothing but the odd numbers and 72edo's nearest steps to the primes (114 for 3, 167 for 5, 202 for 7
// and 249 for 11), in which a secor is 7 steps. 31 times 7 is one more than 3 times 72, so 31 undoes it.
const ODD=[1,3,5,7,9,11,15],STEPS={2:72,3:114,5:167,7:202,11:249},gcd=(a,b)=>b?gcd(b,a%b):a,mod=(a,n)=>((a%n)+n)%n;
const steps=n=>{let s=0;for(const q of [2,3,5,7,11])while(n%q===0){n/=q;s+=STEPS[q];}return s;};
const secors=(n,d)=>{const s=mod((steps(n)-steps(d))*31,72);return s>36?s-72:s;};
const ratios=[];for(const a of ODD)for(const b of ODD)if(a!==b&&gcd(a,b)===1)ratios.push([a,b]);
const apart=new Set(ratios.map(([a,b])=>secors(a,b)));
/** All sets that hold 0 in which any two are `allowed` apart, by size, each once however it is moved. */
function sets(allowed,key,add){
 const out=new Map();let level=[[...key.zero]];
 for(let size=2;level.length;size++){
  const next=new Map();for(const set of level)for(const x of allowed)if(!set.some(y=>key.same(x,y))&&set.every(y=>key.allowed(x,y))){const all=add([...set,x]);next.set(all.id,all.set);}
  level=[...next.values()];if(level.length)out.set(size,[...next.keys()]);
 }
 return out;
}
test('the catalogue has every chord whose pairs are all intervals of the 15-odd limit without 13, once',()=>{
 assert.deepEqual([...apart].filter(x=>x>0).sort((a,b)=>a-b),[1,2,3,5,6,7,8,9,12,13,14,15,16,17,19,22]);
 const lowest=set=>{const s=[...set].sort((a,b)=>a-b).map((x,_,all)=>x-all[0]);return {id:s.join('-'),set:s};};
 const all=sets([...apart],{zero:[0],same:(x,y)=>x===y,allowed:(x,y)=>apart.has(x-y)},lowest);all.delete(2);
 const want=[...all.values()].flat();assert.equal(want.length,1250);assert.deepEqual(blackjack.chords.map(c=>c.id).sort(),want.sort());
 assert.deepEqual([3,4,5,6,7,8,9].map(n=>blackjack.chords.filter(c=>c.size===n).length),[3,4,5,6,7,8,9].map(n=>all.get(n).length));
});
test('the just ones are those that whole numbers make, and no others',()=>{
 // Chords of ratios, as sets of fractions within an octave, and the places in the chain that they come to.
 const within=([n,d])=>{while(n>=2*d)d*=2;while(n<d)n*=2;const g=gcd(n,d);return n/g+'/'+d/g;},read=t=>t.split('/').map(Number),over=(x,y)=>{const [a,b]=read(x),[c,d]=read(y);return within([a*d,b*c]);};
 const intervals=[...new Set(ratios.map(within))],there=new Set(intervals);
 const form=set=>{const all=set.map(r=>set.map(x=>over(x,r)).sort().join(' ')).sort();return {id:all[0],set:all[0].split(' ')};};
 const just=sets(intervals,{zero:['1/1'],same:(x,y)=>x===y,allowed:(x,y)=>there.has(over(x,y))},form);just.delete(2);
 const ids=new Set([...just.values()].flat().map(id=>{const at=id.split(' ').map(r=>secors(...read(r))),low=Math.min(...at);return at.map(x=>x-low).sort((a,b)=>a-b).join('-');}));
 assert.deepEqual(blackjack.chords.filter(c=>c.just).map(c=>c.id).sort(),[...ids].sort());assert.equal(ids.size,200);
 for(const c of blackjack.chords)assert.equal(c.just,['otonal','utonal','ambitonal'].includes(c.kind),c.name);
});
test('a name says what the notes are, and each chord has one of its own',()=>{
 assert.equal(new Set(blackjack.chords.map(c=>c.name)).size,1250);
 for(const c of blackjack.chords){
  const cents=p.chordCents(c.name);assert.equal(cents.length,c.size);
  c.ratios.forEach((r,i)=>{const [n,d]=r.split('/').map(Number);assert.ok(Math.abs(1200*Math.log2(n/d)-cents[i])<1e-6);assert.equal(secors(n,d),c.powers[i]-c.powers[0]);});
  assert.equal(chord(c.mirror).mirror,c.id);assert.equal(c.inCore.filter(Boolean).length,3);assert.ok(chord(c.core));
  // The simplest interval in it is the one that it is filed under.
  assert.equal(c.family,blackjack.intervals[c.has.findIndex(Boolean)].ratio);
 }
 for(const c of blackjack.chords.filter(c=>!c.just)){
  // Each comma that a tempered chord is named for is nothing in Miracle.
  for(const comma of c.commas){const [n,d]=comma.split('/').map(Number);assert.equal(steps(n),steps(d),comma);assert.equal(secors(n,d),0);}
  assert.ok(c.commas.length,c.name);
 }
});
test('just chords know their harmonics',()=>{
 assert.deepEqual(p.chordHarmonics(named('4:5:6:7')),{over:[1,3,5,7],under:[15,21,35,105]});assert.deepEqual(p.chordHarmonics(named('10:12:15')).under,[1,3,5]);assert.equal(p.chordHarmonics(chord('0-3-6')),null);
 for(const c of blackjack.chords.filter(c=>c.just&&c.id!=='0-1-2')){const {over,under}=p.chordHarmonics(c),high=x=>x.at(-1);assert.equal(c.kind,high(over)<high(under)?'otonal':high(over)>high(under)?'utonal':'ambitonal',c.name);}
});
test('Blackjack has 939 of them, and its root both 4:5:6 and 10:12:15',()=>{
 assert.equal(blackjack.scale,'Blackjack');assert.deepEqual([blackjack.first,blackjack.last],[-7,13]);
 assert.equal(blackjack.chords.filter(c=>p.chordRoots(blackjack,c).length).length,939);
 assert.deepEqual(p.chordRoots(blackjack,named('4:5:6')),[0,1,2,3,4,5,6,7]);assert.deepEqual(p.chordRoots(blackjack,named('10:12:15')),[-7,-6,-5,-4,-3,-2,-1,0]);
 // No hexad of 11 fits, and in Canasta the root has both of them.
 assert.equal(p.chordRoots(blackjack,named('4:5:6:7:9:11')).length,0);const canasta=p.chordCatalogue(chain(31,15));assert.equal(canasta.scale,'Canasta');
 for(const c of [named('4:5:6:7:9:11'),chord(named('4:5:6:7:9:11').mirror)])assert.ok(p.chordRoots(canasta,c).some(r=>p.chordPlaces(c,r).includes(0)),c.name);
 for(const c of blackjack.chords)for(const root of p.chordRoots(blackjack,c)){const own=p.chordPlaces(c,root);assert.equal(own[0],root);assert.ok(own.every(x=>x>=-7&&x<=13));assert.deepEqual(p.chordAt(blackjack,own),{chord:c,root});}
});
test('notes tell which chords they are in',()=>{
 assert.equal(p.chordAt(blackjack,[0,-7,6,0]).chord.name,'4:5:6');assert.equal(p.chordAt(blackjack,[0,4,6]),null);assert.equal(p.chordAt(blackjack,[]),null);
 const some=p.chordsWith(blackjack,[0,6]);assert.ok(some.length>100);
 for(const {chord:c,roots} of some)for(const r of roots)assert.ok([0,6].every(x=>p.chordPlaces(c,r).includes(x)));
 const brute=blackjack.chords.filter(c=>p.chordRoots(blackjack,c).some(r=>[0,6].every(x=>p.chordPlaces(c,r).includes(x))));assert.deepEqual(some.map(x=>x.chord.id),brute.map(c=>c.id));
 assert.deepEqual([0,6,-7,-2,13,-6,4,12].map(x=>p.placeRatio(blackjack,x)),['1/1','3/2','5/4','7/4','6/5','4/3',null,'9/8']);
});
test('the groups hold every chord once, in order',()=>{
 for(const by of ['interval','kind','notes','scale']){const g=p.groupChords(blackjack,blackjack.chords,by);assert.equal(new Set(g.flatMap(x=>x.chords)).size,1250);assert.equal(g.reduce((n,x)=>n+x.chords.length,0),1250);}
 const by=what=>p.groupChords(blackjack,blackjack.chords,what);
 assert.deepEqual(by('interval').slice(0,5).map(g=>g.core.name),['4:5:6','10:12:15','6:7:9','14:18:21','1:11/9:3/2']);assert.deepEqual(by('kind').slice(0,3).map(g=>[g.kind,g.chords.length]),[['otonal',96],['utonal',96],['ambitonal',8]]);
 assert.deepEqual(by('scale').map(g=>g.scale),['Miracle[10]','Blackjack','Canasta']);const families=by('interval').map(g=>g.family);assert.equal(families.filter((f,i)=>f!==families[i-1]).length,new Set(families).size);
 assert.throws(()=>by('colour'),RangeError);
});
test('only tunings in which the intervals are what they are called have the catalogue',()=>{
 for(const ref of [reference({family:'equal',divisions:72}),chain(12,3,'2^(18/31)',''),reference({family:'just',ratios:'1/1 5/4 3/2'}),null])assert.equal(p.chordCatalogue(ref),null);
 // Another generator of the same temperament will do, but not one of 10edo or 11edo, and not the same size in another one.
 for(const g of ['2^(3/31)','2^(4/41)','2^(11664/120000)'])assert.equal(p.chordCatalogue(chain(21,7,g,''))?.scale,'Blackjack',g);
 for(const g of ['2^(1/10)','2^(1/11)','2^(5/52)'])assert.equal(p.chordCatalogue(chain(10,0,g,'')),null,g);assert.equal(p.chordCatalogue(chain(21,7,miracle.generator,'magic')),null);
});

test('any temperament has its chords, searched from the mapping: Miracle’s are the catalogue’s own',async()=>{
 const {searchChords}=await import('../chord-search.mjs'),m=await import('../../xen-math/index.mjs'),found=searchChords(m.catalogMapping('miracle11'));
 assert.deepEqual(found.chords.map(c=>c.id).sort(),blackjack.chords.map(c=>c.id).sort());
 for(const c of found.chords)assert.equal(c.just,chord(c.id).just,c.name);
 for(const t of p.TEMPERAMENTS.filter(t=>t.periods===1)){
  const map=m.catalogMapping(t.key),at=text=>m.mapTemperamentInterval(map,m.parseExactInterval(text)).generatorCoordinates,book=searchChords(map);assert.ok(book.chords.length,t.key);assert.equal(new Set(book.chords.map(c=>c.name)).size,book.chords.length);
  for(const c of book.chords){
   const cents=p.chordCents(c.name),low=Math.min(...c.ratios.map(r=>Number(at(r)[1])));
   c.ratios.forEach((r,i)=>{const [n,d]=r.split('/').map(Number);assert.ok(Math.abs(1200*Math.log2(n/d)-cents[i])<1e-6,c.name);assert.equal(Number(at(r)[1])-low,c.powers[i],t.key+' '+c.name);});
   for(const comma of c.commas)assert.ok(at(comma).every(x=>x===0n),t.key+' tempers out '+comma);
   assert.equal(c.just,!c.commas.length);
  }
 }
 // 19-EDO's magic scale of ten, meantone and orwell.
 const magic=p.chordCatalogue(chain(10,0,'2^(6/19)','magic'));assert.equal(magic.scale,'Magic[10]');assert.equal(magic.chords[0].name,'4:5:6');
 for(const key of ['septimal','orwell11']){const tuning=p.temperamentTunings(key)[0],v=p.temperamentValues(key,tuning,p.usualCount(key)),book=p.chordCatalogue(reference(v,v.period));for(const name of ['4:5:6','10:12:15'])assert.ok(p.chordRoots(book,book.chords.find(c=>c.name===name)).includes(0),key+' '+name);
  for(const by of ['interval','kind','notes','scale'])assert.equal(p.groupChords(book,book.chords,by).flatMap(g=>g.chords).length,book.chords.length);}
 // A scale whose notes have run together has none.
 assert.equal(p.chordCatalogue(chain(21,7,'2^(1/10)')),null);
});

test('a chord whose notes are on the board has a shape on it, wider than usual only where it must be',()=>{
 const tuning=p.hexTuning(chain(21,7)),ROOT=1200*Math.log2(220),stretched=new Set();let tried=0;
 for(const id of ['wilson','compact','bosanquet']){
  const {right,upRight,chain:up}=p.hexLayouts(tuning).find(x=>x.id===id),own={root:ROOT,right,upRight,chain:up},b=p.createHexBoard(tuning,{...own,shift:p.bestHexShift(tuning,own,[])});
  for(const c of blackjack.chords)for(const root of p.chordRoots(blackjack,c)){
   const shapes=p.hexChordShapes(b,p.chordPlaces(c,root).map(x=>tuning.chain.places.indexOf(x)),{most:1});tried++;assert.equal(shapes.length,1,id+' '+c.name+' on '+root);if(shapes[0].reach>8)stretched.add(id);
  }
 }
 assert.equal(tried,3*5327);assert.deepEqual([...stretched],['wilson']);
 // A step that no key has can't be reached by looking further.
 const few=p.createHexBoard(tuning,{root:ROOT,right:7,upRight:7}),gone=tuning.chain.places.findIndex((_,i)=>!few.keys.some(k=>k.degree===i));assert.ok(gone>=0);assert.deepEqual(p.hexChordShapes(few,[gone]),[]);
});

test('Blackjack that is chosen as a scale of 72edo has the board and the chords of Miracle, on the same pitches',()=>{
 // A division with some of its steps chosen, by their places in the chain of secors.
 const chosen=(n,step,places)=>{const steps=places.map(k=>((k*step)%n+n)%n).sort((a,b)=>a-b),refs=p.planRail(null,{rootHz:220,period:'2/1',scale:{kind:'custom',indices:steps},tuning:{family:'equal',divisions:n}}).context.collection.references;return [refs.find(r=>r.id===p.RAIL_TUNING),refs.find(r=>r.id===p.RAIL_SCALE)];};
 const run=(first,last)=>Array.from({length:last-first+1},(_,i)=>first+i),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
 for(const [count,down] of [[21,7],[21,10],[21,0],[11,0],[31,15]]){
  const [ref,scale]=chosen(72,7,run(-down,count-1-down)),own=chain(count,down,'2^(7/72)'),a=p.hexTuning(ref,scale),b=p.hexTuning(own);
  assert.equal(a.size,count);a.cents.forEach((c,i)=>near(c,b.cents[i]));assert.deepEqual(a.layers,b.layers);assert.deepEqual(a.chain.places,b.chain.places);assert.deepEqual(a.chain.turns,b.chain.turns);assert.equal(a.chain.within,72);
  assert.deepEqual(a.members,scale.members.map(x=>x.id));assert.deepEqual(p.hexLayouts(a),p.hexLayouts(b));
  const [{right,upRight,chain:up}]=p.hexLayouts(a),at=t=>p.createHexBoard(t,{root:7200,right,upRight,chain:up});at(a).keys.forEach((k,i)=>{const o=at(b).keys[i];assert.equal(k.index,o.index);near(k.pitch,o.pitch);});
  const [x,y]=[p.chordCatalogue(ref,scale),p.chordCatalogue(own)];assert.deepEqual([x.name,x.scale,x.size,x.first,x.last],[y.name,y.scale,y.size,y.first,y.last]);assert.equal(x.chords,y.chords);
  assert.equal(p.hexTuning(ref,scale),a);assert.equal(p.chordCatalogue(ref,scale),x);assert.equal(p.hexTuning(ref).size,72,'the division itself is as it was');assert.equal(p.chordCatalogue(ref),null);
 }
 // One borrowed from beyond the end leaves a place between, and that step of the division is there too.
 const [ref,scale]=chosen(72,7,[...run(-10,10),12]),t=p.hexTuning(ref,scale);assert.deepEqual([t.size,t.chain.first,t.chain.last],[23,-10,12]);assert.equal(t.members.filter(id=>!scale.members.some(x=>x.id===id)).join(),'step-'+11*7%72);
 for(const [n,step,places] of [[31,3,run(-7,13)],[41,4,run(-7,13)]])assert.equal(p.hexTuning(...chosen(n,step,places)).chain.within,n);
 // Other scales, and too few notes of the chain, are still scales of the whole division.
 for(const [n,step,places] of [[72,7,run(0,8)],[72,7,[...run(0,9),20]],[72,30,run(-1,10)],[31,18,run(-3,8)],[12,7,run(-1,5)],[53,5,run(0,20)]]){const [r,s]=chosen(n,step,places);assert.equal(p.hexTuning(r,s),p.hexTuning(r),n+' '+places);assert.equal(p.chordCatalogue(r,s),null);}
});

const split=p.TEMPERAMENTS.filter(t=>t.periods>1);
test('where the period is part of an octave, the chords are those that pairs of generators and periods give',async()=>{
 const m=await import('../../xen-math/index.mjs'),LIMIT=[1,3,5,7,9,11,13,15];assert.equal(split.length,12);
 for(const t of split){
  // Another way to the same: a note is a pair, and a chord is the first of its forms from each of its own notes.
  const q=t.periods,map=m.catalogMapping(t.key),pair=text=>{const [part,place]=m.mapTemperamentInterval(map,m.parseExactInterval(text)).generatorCoordinates.map(Number);return [place,mod(part,q)];};
  const fits=n=>{for(const x of t.primes)while(n%x===0)n/=x;return n===1;},less=(x,y)=>[x[0]-y[0],mod(x[1]-y[1],q)],word=x=>x.join(','),order=(x,y)=>x[0]-y[0]||x[1]-y[1];
  const all=new Map();for(const a of LIMIT)for(const b of LIMIT)if(a!==b&&fits(a)&&fits(b)){const x=pair(a+'/'+b);if(word(x)!=='0,0')all.set(word(x),x);}
  const form=set=>{const forms=set.map(o=>{const own=set.map(x=>less(x,o)).sort(order);return {id:own.map(word).join(' '),set:own};}).sort((x,y)=>x.id<y.id?-1:1);return forms[0];};
  const found=sets([...all.values()],{zero:[[0,0]],same:(x,y)=>word(x)===word(y),allowed:(x,y)=>all.has(word(less(x,y)))},form);found.delete(2);
  const v=p.temperamentValues(t.key,p.temperamentTunings(t.key)[0],p.usualCount(t.key)),book=p.chordCatalogue(reference(v,v.period)),pairs=c=>c.powers.map(n=>[Math.floor(n/q),mod(n,q)]);
  assert.equal(book.periods,q);assert.deepEqual(book.chords.map(c=>form(pairs(c)).id).sort(),[...found.values()].flat().sort(),t.key);
  assert.equal(new Set(book.chords.map(c=>c.name)).size,book.chords.length);
  for(const c of book.chords){
   const own=pairs(c);c.ratios.forEach((r,i)=>assert.equal(word(pair(r)),word(less(own[i],own[0])),t.key+' '+c.name));
   for(const comma of c.commas)assert.equal(word(pair(comma)),'0,0',t.key+' '+comma);
   assert.equal(c.just,!c.commas.length);assert.ok(book.byId.get(c.core),c.core);assert.equal(book.byId.get(c.mirror).mirror,c.id);assert.equal(c.family,book.intervals[c.has.findIndex(Boolean)].ratio);
  }
  for(const by of ['interval','kind','notes','scale'])assert.equal(p.groupChords(book,book.chords,by).flatMap(g=>g.chords).length,book.chords.length);
 }
});
test('a chord of a tuning with several periods is in tune over each root, has keys, and is found again from them',()=>{
 for(const t of split)for(const tuned of p.temperamentTunings(t.key).filter(x=>['cwe','we'].includes(x.id))){
  const v=p.temperamentValues(t.key,tuned,p.usualCount(t.key)),ref=reference(v,v.period),book=p.chordCatalogue(ref),tuning=p.hexTuning(ref),{notes,cents}=p.octaveNotes(book,tuning),octave=tuning.period*t.periods;
  assert.equal(notes.length,tuning.size*t.periods);assert.equal(new Set(notes).size,notes.length);assert.ok(cents.every((c,i)=>!i||c>cents[i-1]));
  const layout=p.hexLayouts(tuning)[0],own={root:1200*Math.log2(220),right:layout.right,upRight:layout.upRight,...(layout.chain===undefined?{}:{chain:layout.chain})},board=p.createHexBoard(tuning,own),keys=new Map(board.keys.map(k=>[k.index,k]));
  const errors=p.tuningErrors(t.key,{period:v.period,generator:v.generator}),most=Math.max(...errors.map(e=>Math.abs(e.cents)));let sounded=0;
  for(const c of book.chords){
   const roots=p.chordRoots(book,c);assert.equal(roots.length,Math.max(0,book.size-c.span)*t.periods);assert.equal(new Set(roots).size,roots.length);
   for(const root of roots){
    const steps=p.chordPlaces(c,root).map(n=>notes.indexOf(n));assert.ok(!steps.includes(-1),t.key+' '+c.name);
    steps.forEach((s,i)=>{const [n,d]=c.ratios[i].split('/').map(Number),off=mod(cents[s]-cents[steps[0]]-1200*Math.log2(n/d)+octave/2,octave)-octave/2;assert.ok(Math.abs(off)<4*most+1,t.key+' '+c.name+' '+off);});
    const again=p.chordAt(book,steps.map(s=>notes[s]));assert.equal(again.chord,c);
   }
   if(!roots.length||sounded>40)continue;sounded++;
   // The keys are as far apart as the notes, whole octaves aside. A tritone must not be taken for an octave.
   const root=roots[0],steps=p.chordPlaces(c,root).map(n=>notes.indexOf(n)),[shape]=p.hexChordShapes(board,steps,{most:1,periods:t.periods});
   if(shape)shape.keys.forEach((k,i)=>{const off=mod(keys.get(k).pitch-own.root-cents[steps[i]]+octave/2,octave)-octave/2;assert.ok(Math.abs(off)<1e-6,t.key+' '+c.name);});
  }
  assert.ok(sounded);
 }
 // The fifth and the tritone of Pajara are in one stretch of both chains.
 const v=p.temperamentValues('pajara11',p.temperamentTunings('pajara11')[0],6),book=p.chordCatalogue(reference(v,v.period)),named=name=>book.chords.find(c=>c.name===name);
 assert.equal(book.scale,'Pajara[12]');assert.equal(p.placeRatio(book,1),'7/5');assert.equal(p.chordRoots(book,named('4:5:6:7')).length,2*(6-named('4:5:6:7').span));
});
