import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../xen-math/index.mjs';
import * as music from '../../xen-music/index.mjs';
import * as C from '../tuning-choices-model.mjs';
import * as R from '../tuning-rail-model.mjs';
import {createPitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
const context=(tuning,period='2/1',old=null)=>R.planRail(old,{rootHz:220,period,scale:null,tuning}).context;
const chain=(generator,count,period='2/1',down=0)=>R.readRail(context({family:'temperament',generator,count,down,mappingKey:''},period)).tuning.label;
const cents=r=>{const [n,d]=r.split('/').map(Number);return 1200*Math.log2(n/d);};

test('the sets of ratios are what they are called',()=>{
 const get=id=>C.RATIO_SETS.find(s=>s.id===id).ratios;
 for(const [id,limit] of [['diamond-7',7],['diamond-11',11]]){
  const want=m.oddLimitDiamond(limit).map(x=>R.ratioText(x.interval));
  assert.deepEqual(get(id),want);assert.equal(want.length,limit===7?13:29);
 }
 // Products of two of 1, 3, 5 and 7, over 1·3.
 const pairs=[3,5,7,15,21,35].map(n=>{let c=cents(n+'/3');return c-1200*Math.floor(c/1200);}).sort((a,b)=>a-b);
 get('hexany').forEach((r,i)=>near(cents(r),pairs[i]));
 assert.deepEqual(get('harmonics-8'),['1/1','9/8','5/4','11/8','3/2','13/8','7/4','15/8']);
 assert.deepEqual(get('subharmonics-8'),['1/1','16/15','8/7','16/13','4/3','16/11','8/5','16/9']);
 for(const s of C.RATIO_SETS){assert.equal(s.ratios[0],'1/1');const c=s.ratios.map(cents);assert.ok(c.every((x,i)=>x<1200&&(!i||x>c[i-1])),s.id);}
});

test('a lattice has 3 across, 5 up, and the ratios that are one step away',()=>{
 const {nodes,edges}=C.ratioLattice(['1/1','5/4','3/2']),at=r=>nodes.find(n=>n.ratio===r);
 assert.deepEqual([at('1/1').x,at('1/1').y,at('3/2').x,at('3/2').y,at('5/4').x,at('5/4').y],[0,0,1,0,0,1]);
 assert.deepEqual(nodes.filter(n=>n.chosen).map(n=>n.ratio),['1/1','5/4','3/2']);
 assert.deepEqual(nodes.filter(n=>!n.chosen).map(n=>n.ratio).sort(),['15/8','25/16','4/3','5/3','6/5','8/5','9/8']);
 assert.ok(edges.some(e=>e.prime===3&&e.from==='1/1'&&e.to==='3/2'));assert.ok(edges.some(e=>e.prime===5&&e.from==='3/2'&&e.to==='15/8'));
 for(const {prime,from,to} of edges){const c=cents(from)+cents(prime+'/1')-cents(to);near(c/1200,Math.round(c/1200));}
 const seven=C.ratioLattice(['1/1','7/4']).nodes.find(n=>n.ratio==='7/4');near(seven.x,13/40);near(seven.y,11/40);
 assert.ok(C.ratioLattice(C.RATIO_SETS.at(-1).ratios).nodes.every(n=>n.chosen),'a full lattice has no room for more');
 assert.equal(C.ratioLattice(['1/1','17/16']),null);assert.throws(()=>C.ratioLattice(['5']),/ratio/);
});

test('a ratio is added in its place or taken out, but never 1/1 or the last but one',()=>{
 assert.deepEqual(C.toggleRatio(['1/1','3/2'],'5/2'),['1/1','5/4','3/2']);
 assert.deepEqual(C.toggleRatio(['1/1','5/4','3/2'],'5/4'),['1/1','3/2']);
 assert.deepEqual(C.toggleRatio(['1/1','3/2'],'3/2'),['1/1','3/2']);assert.deepEqual(C.toggleRatio(['1/1','5/4','3/2'],'1/1'),['1/1','5/4','3/2']);
});

test('a horogram has the MOS scales of its generator, and no others',()=>{
 const labels=(g,p='2/1',o)=>C.horogram(g,p,o).map(r=>r.label);
 assert.deepEqual(labels('2^(7/12)'),['1L 1s','2L 1s','2L 3s','5L 2s','12 equal']);
 assert.deepEqual(labels('2^(18/31)'),['1L 1s','2L 1s','2L 3s','5L 2s','7L 5s','12L 7s','31 equal']);
 assert.deepEqual(labels('2^(3/22)','2/1',{rings:12}),['1L 1s','1L 2s','1L 3s','1L 4s','1L 5s','1L 6s','7L 1s','7L 8s','22 equal']);
 // Independently: a chain is on the list when its steps have two sizes and it follows from the ring inside it.
 for(const [g,p] of [['2^(6970/12000)','2/1'],['2^(3160/12000)','2/1'],['2^(5000/12000)','3/1'],['5^(1/4)','2/1']]){
  const G=R.centsOf(R.parsePeriod(g)),P=R.centsOf(R.parsePeriod(p)),rings=C.horogram(g,p,{rings:20});
  for(const {count,cents:c,large,small,equal} of rings){
   const want=Array.from({length:count},(_,i)=>((i*G)%P+P)%P).sort((a,b)=>a-b);want.forEach((x,i)=>near(c[i],x,1e-5));
   const steps=c.map((x,i)=>(c[i+1]??P)-x),L=Math.max(...steps),s=Math.min(...steps);
   assert.ok(steps.every(x=>Math.abs(x-L)<1e-5||Math.abs(x-s)<1e-5));
   if(equal)near(L,s,1e-5);else{assert.equal(steps.filter(x=>Math.abs(x-L)<1e-5).length,large);assert.equal(large+small,count);}
  }
  assert.ok(rings.every((r,i)=>!i||r.count>rings[i-1].count));
 }
 assert.equal(C.horogram('2^(7/12)','2/1',{rings:3}).length,3);
});

test('the MOS of a chain are those that exact comparison finds, and those it is too small for',()=>{
 for(const [g,p] of [['3/2','2/1'],['5^(1/4)','2/1'],['2^(13/22)','2/1'],['2^(7/12)','2/1'],['2^(697/1200)','2/1'],['9/7','3/1'],['3^(3/13)','3/1'],['7/4','2/1'],['2^(1/2)','2/1']]){
  const [G,P]=[g,p].map(R.parsePeriod),want=m.discoverMos(G,P,60),got=R.chainMos(G,P,60);
  assert.deepEqual(got.levels.map(x=>[x.count,x.large,x.small]),want.levels.map(x=>[x.cardinality,x.pattern.largeCount,x.pattern.smallCount]),g);
  want.levels.forEach((x,i)=>{near(got.levels[i].L,R.centsOf(x.large));near(got.levels[i].s,R.centsOf(x.small));});assert.equal(got.equalDivision,want.equalDivision??null);
 }
 // In any period, a generator to the nearest cent makes the scale that its ring shows.
 for(const p of ['2/1','3/1','3/2','5/2','2^(317/200)']){
  const P=R.centsOf(R.parsePeriod(p));
  for(let c=20;c<P-20;c+=67){const g=C.generatorNear(c,p),ring=C.horogram(g,p).at(-1);near(R.centsOf(R.parsePeriod(g)),c,.6);assert.equal(chain(g,ring.count,p),ring.label,g+' in '+p);}
 }
 assert.equal(C.generatorNear(700,'2/1'),'2^(7/12)');
});

test('temperament sizes and chains',()=>{
 const sizes=id=>C.temperamentSizes(R.TEMPERAMENT_PRESETS.find(p=>p.id===id));
 assert.deepEqual(sizes('meantone-quarter'),[5,7,12,19,31]);assert.ok(sizes('porcupine').includes(8));assert.ok(sizes('orwell').includes(9));
 for(const p of R.TEMPERAMENT_PRESETS)assert.ok(sizes(p.id).includes(p.count));
 assert.deepEqual(C.chainCents('3/2','2/1',2,1).map(x=>Math.round(x)),[0,498]);
});

test('a chain without a name is called after its MOS',()=>{
 assert.equal(chain('2^(697/1200)',7),'5L 2s');assert.equal(chain('2^(697/1200)',7,'2/1',3),'5L 2s');
 assert.equal(chain('2^(697/1200)',8),'Generator chain · 8');assert.equal(chain('2^(700/1200)',12),'12 equal');
 assert.equal(chain('3/2',7),'Pythagorean · 7');assert.equal(chain('2^(5/12)',4,'3/1'),'3L 1s');assert.equal(chain('2^(5/12)',5,'3/1'),'Generator chain · 5');
});

test('undo gives a changed tuning all its guides and snapping back, and a part of one only that part',()=>{
 const first=context({family:'equal',divisions:31}),h=createPitchWorkstationSession(createPitchDocument({project:music.createPitchContourProject({context:first})}));
 const all=()=>h.snapshot().value.project.context.collection.references[0].members.map(x=>({referenceId:'tuning',memberId:x.id}));
 const change=tuning=>{const next=context(tuning,'2/1',h.snapshot().value.project.context);assert.equal(h.commit(h.prepareReference(next),'Change'),true);};
 const counts=()=>{const s=h.snapshot().settings;return [s.pitchVisible.length,s.pitchTargets.length,s.snapSource];};
 h.configure({pitchVisible:all(),pitchTargets:all(),snapSource:'tonal'});
 change({family:'temperament',generator:'2^(3/22)',count:8,down:0,mappingKey:''});h.configure({pitchVisible:all(),pitchTargets:all()});assert.deepEqual(counts(),[8,8,'tonal']);
 h.undo();assert.deepEqual(counts(),[31,31,'tonal']);h.redo();assert.deepEqual(counts(),[8,8,'tonal']);
 h.configure({pitchTargets:all().slice(0,3)});h.undo();assert.deepEqual(counts(),[31,0,'tonal'],'part of a tuning is not all of another');
 h.configure({pitchVisible:'none'});h.redo();assert.deepEqual(counts(),[0,0,'tonal'],'hidden guides stay hidden');
});

test('an edit can join the one before it as one step to undo',()=>{
 const note=music.createSecondsEvent({id:'a',start:0,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:m.hzToPitch(300)}]});
 const h=createPitchWorkstationSession(createPitchDocument({project:music.createPitchContourProject({events:[note],context:context({family:'equal',divisions:31})})})),start=h.snapshot().value;
 const move=deltaCents=>h.prepare({kind:'move',ids:['a'],deltaCents}),pitch=()=>h.snapshot().realized.events[0].pitchCurve[0].pitch;
 assert.throws(()=>h.commit(move(10),'Move',{join:true}),/no edit to join/);
 const seen=[];h.subscribe(({kind})=>seen.push(kind));
 h.commit(h.prepareReference(context({family:'equal',divisions:19},'2/1',start.project.context)),'Change');
 assert.equal(h.commit(move(100),'In 19edo',{join:true}),true);near(pitch(),m.hzToPitch(300)+100);assert.deepEqual(seen,['edit','edit']);
 assert.equal(h.snapshot().value.project.context.collection.references[0].members.length,19);assert.equal(h.snapshot().lastAction,'In 19edo');
 const end=h.snapshot().value;assert.equal(h.undo(),true);assert.equal(h.snapshot().value,start);assert.equal(h.snapshot().canUndo,false);assert.equal(h.redo(),true);assert.equal(h.snapshot().value,end);
 assert.equal(h.commit(move(0),'Nothing',{join:true}),false);assert.equal(h.snapshot().value,end);
 h.commit(move(5),'Move');h.commit(move(5),'Move');assert.equal(h.undo(),true);near(pitch(),m.hzToPitch(300)+105);
});

test('Miracle has the sizes that have names, and a tuning is called after them',()=>{
 const preset=R.TEMPERAMENT_PRESETS.find(p=>p.id==='miracle'),sizes=C.temperamentSizes(preset);near(R.centsOf(R.parsePeriod(preset.generator)),700/6);
 for(const s of preset.scales){assert.ok(sizes.includes(s.count),s.name+' is a MOS');assert.ok(s.down<s.count);assert.equal(R.namedScale(preset,s.count),s);}
 assert.equal(R.namedScale(preset,12),null);assert.equal(R.namedScale(R.TEMPERAMENT_PRESETS[0],12),null);assert.equal(R.namedScale(undefined,21),null);
 const label=count=>R.readRail(context({family:'temperament',generator:preset.generator,count,down:0,mappingKey:R.presetMappingKey('miracle')})).tuning.label;
 assert.deepEqual([10,21,31,41,12].map(label),['Miracle · 10','Miracle · Blackjack','Miracle · Canasta','Miracle · StudLoco','Miracle · 12']);
 // The secor tempers out the commas of the mapping that it is given.
 assert.equal(R.presetMappingKey('miracle'),'miracle11');assert.deepEqual(m.TEMPERAMENT_CATALOG.find(t=>t.key==='miracle11').mapping.map(row=>row.map(Number)),[[1,1,3,3,2],[0,6,-7,-2,15]]);
});
