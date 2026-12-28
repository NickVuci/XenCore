// The HexBoard: which step of a tuning each of its keys plays, the layouts to choose from, and which key to use for a
// note that several play. It has 140 buttons in 14 rows of 10, and 7 at the left edge are commands. How a key looks, and
// the cable to a real board, are an app's.
//
// A layout is two whole numbers: how many steps higher the key to the right is, and the one up and to the right. So every
// key plays a step of the tuning, whatever tuning it is. In an equal division a chord has one shape all over the board.
// In a scale with unequal steps a shape keeps its number of steps.
//
// A chain of generators, such as Blackjack, can also be laid out by its generators: the two numbers then say how many of them
// the next keys are along the chain, in the nearest octave, and `chain` is a third number. A chord has one shape as long as
// its notes are in one stretch of the chain. Beyond the last note the chain begins again, `chain` octaves higher.
import {MIN_PITCH,MAX_PITCH} from './pitch-range.mjs';
import {centsOf,describeTuning,mosSizes,ratioText,parsePeriod} from './tuning-rail-model.mjs';
const freeze=Object.freeze,TALL=Math.sqrt(3)/2,SAME=.01;
function fail(message){throw new RangeError('HexBoard: '+message);}
const mod=(a,n)=>((a%n)+n)%n,gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b)[a,b]=[b,a%b];return a;};

// ---- The keys --------------------------------------------------------------
const MIDDLE=65;
function place(index){
 const row=Math.floor(index/10),column=index%10,half=2*column+(row&1);return {row,column,half};
}
/**
 * The keys that play notes, as `{index,row,column,right,up,x,y}`. `index` is the board's own number. `right` and `up`
 * count keys from the middle one, along a row and up to the right. `x` and `y` are where it is, in key widths, with `y`
 * upwards.
 */
export const HEX_KEYS=freeze(Array.from({length:140},(_,index)=>index).filter(index=>index%20).map(index=>{
 const at=place(index),from=place(MIDDLE),up=from.row-at.row,right=(at.half-from.half-up)/2;
 return freeze({index,row:at.row,column:at.column,right,up,x:right+up/2,y:up*TALL});
}));
/** How many keys apart two keys are. */
const apart=(a,b)=>{const right=b.right-a.right,up=b.up-a.up;return Math.max(Math.abs(right),Math.abs(up),Math.abs(right+up));};

// ---- The steps of a tuning -----------------------------------------------------
// Which of up to four groups a step is in: the scale that a chain of generators begins with, such as the seven naturals,
// then what each larger scale of the same chain adds. `first` and `last` are the ends of the chain, with the root at 0.
function chainLayers(generator,period,first,last){
 const most=last-first+1,{levels,equalDivision}=mosSizes(generator,period,most),some=levels.filter(x=>x.count>=5&&x.count<=12);
 // A scale with more than one of both steps says more than one that is a run of generators with a gap.
 const plain=some.filter(x=>Math.min(x.large,x.small)>1).sort((a,b)=>Math.abs(a.count-7)-Math.abs(b.count-7)||b.count-a.count);
 const base=(plain[0]??some.sort((a,b)=>a.L/a.s-b.L/b.s)[0])?.count;if(!base)return ()=>0;
 // Each scale lies around the one before it. The first begins one generator below the root, like C major with its F.
 const windows=[],sizes=[...levels.map(x=>x.count),equalDivision].filter(n=>n>base&&n<=most).slice(0,2);let start=Math.max(first,Math.min(-1,last+1-base)),n=base;
 for(const next of [base,...sizes]){start=Math.max(first,Math.min(start-Math.floor((next-n)/2),last+1-next));n=next;windows.push([start,start+n]);}
 return k=>{const i=windows.findIndex(([from,to])=>k>=from&&k<to);return i<0?windows.length:i;};
}
// The chain that a tuning is made of, when each of its generators is a note of its own: `places` has the place of every step
// in it, with the root at 0, and `turns` how many periods that many generators are beyond the step.
function chainOf(ref,members,period){
 const info=describeTuning(ref);if(info?.family!=='temperament'||!info.generator||info.count!==members.length)return null;
 const generator=centsOf(parsePeriod(info.generator)),places=members.map(x=>Number(x.id.replace(/^g-(neg-)?/,''))*(x.id.startsWith('g-neg-')?-1:1));
 return freeze({generator,first:Math.min(...places),last:Math.max(...places),places:freeze(places),turns:freeze(places.map(n=>Math.floor(n*generator/period+1e-9)||0))});
}
const fifthOf=(size,period)=>Math.round(size*1200*Math.log2(3/2)/period);
function layersOf(ref,members,cents,period){
 const size=members.length,info=describeTuning(ref);
 if(info?.family==='equal'){
  const fifth=fifthOf(size,period),rings=gcd(fifth,size),around=size/rings,out=Array(size).fill(3);
  if(around<5)return out.fill(0);
  const first=-Math.floor(around*.4),layer=chainLayers(fifth/rings,around,first,first+around-1);
  for(let k=first;k<first+around;k++)out[mod(k*fifth,size)]=layer(k);
  // A fifth that doesn't reach every step leaves whole rings between, such as the quarter tones of 24edo.
  if(rings>1)for(let i=0;i<size;i++){const off=mod(i,rings);if(off)out[i]=Math.min(off,rings-off)*2<rings||rings===2?2:3;}
  return out;
 }
 if(info?.family==='temperament'){
  const power=x=>Number(x.id.replace(/^g-(neg-)?/,''))*(x.id.startsWith('g-neg-')?-1:1),powers=members.map(power),one=members.findIndex(x=>power(x)===1),minus=members.findIndex(x=>power(x)===-1);
  if(one<0&&minus<0)return Array(size).fill(0);
  return powers.map(chainLayers(one<0?period-cents[minus]:cents[one],period,Math.min(...powers),Math.max(...powers)));
 }
 if(info?.family==='just')return members.map(x=>{
  // By the highest prime: 3, 5, 7, and the rest.
  let [n,d]=(ratioText(x.interval)??'1/1').split('/').map(BigInt),highest=2;
  for(const p of [2n,3n,5n,7n]){while(n%p===0n){n/=p;highest=Math.max(highest,Number(p));}while(d%p===0n){d/=p;highest=Math.max(highest,Number(p));}}
  return n>1n||d>1n?3:highest===7?2:highest===5?1:0;
 });
 return Array(size).fill(0);
}
// A run of secors along an equal division, such as Blackjack in 72edo, is played as the chain that it is. A note may be missing
// from it, or two, since a piece can borrow one from beyond the end.
const RUN=10,GAPS=2;
/** What a secor can be, in cents. From 3\31 to 4\41, each interval of Miracle is still the one it is called. */
export const SECOR=freeze([1200*3/31,1200*4/41]);
/** The chain that a scale of an equal division is, as `{generator,first,last,step}` with the steps in one secor, or null. */
function secorsIn(ref,scale,period){
 const info=describeTuning(ref),n=ref.members.length;if(info?.family!=='equal'||Math.abs(period-1200)>1e-6)return null;
 const index=new Map(ref.members.map((x,i)=>[x.id,i])),steps=scale.members.map(x=>index.get(x.id));if(steps.length<RUN||steps.length>=n||steps.includes(undefined)||!steps.includes(0))return null;
 const step=Array.from({length:n},(_,i)=>i).find(s=>s*period/n>=SECOR[0]-1e-6&&s*period/n<=SECOR[1]+1e-6&&gcd(s,n)===1);if(!step)return null;
 // Around the circle of secors, the scale is what is left when its widest gap is taken out.
 const at=new Map(Array.from({length:n},(_,k)=>[k*step%n,k])),places=steps.map(s=>at.get(s)).sort((a,b)=>a-b);
 const [,from]=places.map((p,i)=>[(i?p-places[i-1]:p+n-places.at(-1)),p]).reduce((a,b)=>b[0]>a[0]?b:a),along=places.map(p=>mod(p-from,n)),last=Math.max(...along),root=mod(-from,n);
 return last+1<n&&last+1-steps.length<=GAPS?{generator:step*period/n,first:0-root,last:last-root,step}:null;
}
const tunings=new WeakMap(),runs=new WeakMap();
/**
 * What a board needs of a tuning: `{id,size,period,even,cents,members,layers,chain}`, from its root up over one period.
 * `cents` are over the root, `members` are the names of its steps, and `even` says that they are all one size. `layers` puts
 * each step in one of four groups to colour. `chain` is null, or `{generator,first,last,places,turns}` with the place of each
 * step in the chain of generators that the tuning is. Null for a tuning without a period, which doesn't go on past its last note.
 *
 * `scale` is the scale that is chosen in the tuning, if there is one. When it is a chain of secors in an equal division, such as
 * Blackjack in 72edo, the board needs that chain and not all steps: `members` are then the steps in it, and the chain has
 * `within`, the size of the division. A step that the scale leaves out between them is there as well.
 */
export function hexTuning(ref,scale=null){
 if(!ref?.period)return null;
 if(scale){
  if(!runs.has(scale))runs.set(scale,new WeakMap());const known=runs.get(scale);if(!known.has(ref))known.set(ref,runOf(ref,scale));
  if(known.get(ref))return known.get(ref);
 }
 if(tunings.has(ref))return tunings.get(ref);
 const period=centsOf(ref.period),sorted=ref.members.map(member=>{const c=mod(centsOf(member.interval),period);return {member,cents:period-c<1e-6?0:c};}).sort((a,b)=>a.cents-b.cents);
 const members=sorted.map(x=>x.member),cents=sorted.map(x=>x.cents),size=members.length;
 const tuning=freeze({id:ref.id,size,period,even:cents.every((c,i)=>Math.abs(c-i*period/size)<1e-6),
  cents:freeze(cents),members:freeze(members.map(x=>x.id)),layers:freeze(layersOf(ref,members,cents,period)),chain:chainOf(ref,members,period)});
 tunings.set(ref,tuning);return tuning;
}
function runOf(ref,scale){
 const period=centsOf(ref.period),run=secorsIn(ref,scale,period);if(!run)return null;
 const n=ref.members.length,{generator,first,last,step}=run,list=Array.from({length:last-first+1},(_,i)=>first+i).map(place=>({place,at:mod(place*step,n)})).sort((a,b)=>a.at-b.at),places=list.map(x=>x.place);
 return freeze({id:ref.id,size:list.length,period,even:false,cents:freeze(list.map(x=>x.at*period/n)),members:freeze(list.map(x=>ref.members[x.at].id)),layers:freeze(places.map(chainLayers(generator,period,first,last))),
  chain:freeze({generator,first,last,places:freeze(places),turns:freeze(places.map(k=>Math.floor(k*generator/period+1e-9)||0)),within:n})});
}

// ---- Layouts -------------------------------------------------------------------
/** The whole tone and the semitone of a tuning in steps, the larger first, that together reach every step. */
function tones({size,period}){
 const fifth=fifthOf(size,period),a=2*fifth-size,b=3*size-5*fifth,L=Math.max(a,b),s=Math.min(a,b);
 if(s>0&&L>s&&gcd(L,s)===1)return [L,s];
 // Without a fifth that gives them, the nearest to 9/8 and 16/15.
 const near=ratio=>size*1200*Math.log2(ratio)/period,large=Math.max(2,Math.round(near(9/8)));let small=1;
 for(let n=2;n<large;n++)if(gcd(n,large)===1&&Math.abs(n-near(16/15))<Math.abs(small-near(16/15)))small=n;
 return [large,small];
}
// Of a chain between 1/11 and 1/10 of the period, as in Miracle. Turned, so with the key to the left of another above it:
const DECIMAL=[
 // The hexagonal grid of Erv Wilson's "Mapping of Partch's Scale on Secor's Keyboard" (June 2001), whose three directions are
 // 1, 10 and 11 generators, with the 1 up to the right.
 {id:'wilson',label:'Wilson',right:-11,upRight:-10},
 // Two generators, the whole tone, take 12 the short way round: that is above, one is below right, and 13 above right.
 {id:'compact',label:'Compact',right:-12,upRight:1},
 // The Temperament Explorer's own for Miracle: 8 back above right, one generator below right, and 9 back above.
 {id:'bosanquet',label:'Bosanquet',right:9,upRight:1}
];
/** Octaves from one stretch of the chain to the next, so that the board has all of the scale over the widest range. */
function bestChain(tuning,layout){
 let best=null;
 for(const chain of [0,1,-1]){
  const {notes,degrees}=createHexBoard(tuning,{root:7200,...layout,chain}),steps=new Set(notes.map(n=>n.step));let run=0,longest=0;
  for(let s=notes[0].step;s<=notes.at(-1).step;s++){run=steps.has(s)?run+1:0;longest=Math.max(longest,run);}
  const range=Math.min(longest,6*tuning.size);if(!best||degrees>best.degrees||degrees===best.degrees&&range>best.range+tuning.size/6)best={chain,degrees,range};
 }
 return best.chain;
}
const isDecimal=({chain,period})=>!!chain&&chain.generator>period/11&&chain.generator<period/10&&chain.last-chain.first>=9;
/**
 * The layouts for a tuning, as `{id,label,right,upRight,turned}`, with a `chain` when they go by generators. `turned` ones
 * are meant for a board that is turned a quarter to the right, where the key to the left of another is above it.
 */
export function hexLayouts(tuning){
 if(isDecimal(tuning))return freeze([...DECIMAL.map(l=>freeze({...l,turned:true,chain:bestChain(tuning,l)})),inOrder(tuning)]);
 const {size,period}=tuning,[L,s]=tones(tuning),fifth=fifthOf(size,period),out=[];
 const add=(id,label,right,upRight,turned)=>out.push(freeze({id,label,right,upRight,turned}));
 // Turned, compact has the whole tone above, the semitone below right and their sum above right.
 add('compact','Compact',-L,s,true);
 // The whole tone is above right, the semitone below right, and above is the difference.
 add('bosanquet','Bosanquet',s-L,s,true);
 // Rows of whole tones, with the fifth up to the right and the fourth up to the left.
 const whole=2*fifth-size;if(whole>0&&gcd(whole,fifth)===1)add('wicki-hayden','Wicki–Hayden',whole,fifth,false);
 // The fifth is above, a major third above right and the minor third that completes it above left. In a tuning where 5/4
 // would leave steps out, it is the first of 9/7 and 7/6 that doesn't, and the name says so.
 const third=[['5/4',5/4],['9/7',9/7],['7/6',7/6]].map(([name,r])=>({name,steps:Math.round(size*1200*Math.log2(r)/period)})).find(t=>t.steps>0&&t.steps<fifth&&gcd(t.steps,fifth)===1);
 if(third)add('harmonic-table','Harmonic table'+(third.name==='5/4'?'':' '+third.name),-fifth,third.steps-fifth,true);
 out.push(inOrder(tuning));
 return freeze(out);
}
// One step to the right. The rows are up to ten apart, so none is missed, and the board covers three and a half octaves when
// there are few enough steps in them.
const inOrder=({size,period})=>freeze({id:'in-order',label:'In order',right:1,upRight:Math.max(2,Math.min(10,Math.round((size*4320/period-9.5)/13+.5))),turned:false});
/** Are two layouts the same keys, wherever the board begins? */
export const sameHexLayout=(a,b)=>a.right===b.right&&a.upRight===b.upRight&&a.chain===b.chain;
/** What the six keys around one are to it: `{angle,steps}`, from the right one round to the left, in degrees. */
export function hexNeighbours({right,upRight}){
 return freeze([right,upRight,upRight-right,-right,-upRight,right-upRight].map((steps,i)=>freeze({angle:i*60,steps:steps||0})));
}

// ---- The board -------------------------------------------------------------------
// The step that each key plays. By generators, a key's place in the chain is counted from the middle one's; what lies beyond
// the ends of the chain is the same chain again.
function stepsOf({size,period,chain:own},{right,upRight,shift,chain}){
 if(chain===undefined)return key=>key.right*right+key.up*upRight+shift;
 const length=own.last-own.first+1,byPlace=new Map(own.places.map((p,degree)=>[p,degree])),turns=n=>-Math.round(n*own.generator/period);
 const a=turns(right),b=turns(upRight),again=chain-turns(length),middle=mod(shift,size),from=own.places[middle],lift=Math.floor(shift/size)-own.turns[middle];
 return key=>{
  const at=from+key.right*right+key.up*upRight,stretch=Math.floor((at-own.first)/length),degree=byPlace.get(at-stretch*length);
  return degree+size*(lift+key.right*a+key.up*b+stretch*again+own.turns[degree]);
 };
}
/**
 * A tuning on the board. The middle key plays step `shift` over the root, a pitch in cents. With a `chain`, the layout goes by
 * the generators of the tuning's own. Returns:
 * - `keys`: each of `HEX_KEYS` with its `step`, `degree`, `periodIndex`, `memberId`, `pitch` and `layer`. Keys beyond what
 *   can sound are left out
 * - `notes`: the different pitches from low to high, as `{step,pitch,keys}` with the numbers of the keys that play it
 * - `degrees`: how many steps of the tuning have a key in some octave
 * - `rise`: the way pitch goes up: `x` and `y` are its direction and `cents` is for one key width that way. Along it an
 *   even tuning rises evenly, and an uneven one does on average. Null by generators, where no one way is up
 * - `find(pitch)`: the note at a pitch, or null
 */
export function createHexBoard(tuning,{root,right,upRight,shift=0,chain}){
 if(![right,upRight,shift].every(Number.isSafeInteger)||!right&&!upRight)fail('a layout is two whole numbers of steps, not both 0.');
 if(chain!==undefined&&(!Number.isSafeInteger(chain)||!tuning.chain))fail('only a chain of generators can be laid out by them.');
 if(!Number.isFinite(root))fail('expected the pitch of the root.');
 const {size,period}=tuning,keys=[],bySteps=new Map(),stepOf=stepsOf(tuning,{right,upRight,shift,chain});
 for(const key of HEX_KEYS){
  const step=stepOf(key),degree=mod(step,size),periodIndex=Math.floor(step/size),pitch=root+periodIndex*period+tuning.cents[degree];
  if(pitch<MIN_PITCH||pitch>MAX_PITCH)continue;
  keys.push(freeze({...key,step,degree,periodIndex,memberId:tuning.members[degree],pitch,layer:tuning.layers[degree]}));
  if(!bySteps.has(step))bySteps.set(step,{step,pitch,keys:[]});bySteps.get(step).keys.push(key.index);
 }
 const notes=[...bySteps.values()].sort((a,b)=>a.step-b.step).map(n=>freeze({...n,keys:freeze(n.keys)}));
 const each=period/size,x=right*each,y=(upRight-right/2)*each/TALL,cents=Math.hypot(x,y);
 function find(pitch){
  let low=0,high=notes.length-1;
  while(low<high){const middle=(low+high)>>1;if(notes[middle].pitch<pitch-SAME)low=middle+1;else high=middle;}
  return notes[low]&&Math.abs(notes[low].pitch-pitch)<=SAME?notes[low]:null;
 }
 return freeze({tuning,root,right,upRight,shift,...(chain===undefined?{}:{chain}),keys:freeze(keys),notes:freeze(notes),degrees:new Set(keys.map(k=>k.degree)).size,
  rise:chain===undefined?freeze({x:x/cents,y:y/cents,cents}):null,find});
}
/** The step of a tuning at a pitch, counted from the root, or null between two. */
function stepAt({size,period,cents},root,pitch){
 const turn=Math.floor((pitch-root+SAME)/period),within=pitch-root-turn*period,degree=cents.findIndex(c=>Math.abs(c-within)<=SAME);
 return degree<0?null:turn*size+degree;
}
/**
 * The `shift` with which a layout reaches the most of these pitches. The root stays in the middle, in some octave, when
 * that reaches as many. Among equals it is the one nearest to them.
 */
export function bestHexShift(tuning,{root,right,upRight,chain},pitches){
 const steps=pitches.map(p=>stepAt(tuning,root,p)).filter(s=>s!==null);if(!steps.length)return 0;
 const count=new Map();for(const s of steps)count.set(s,(count.get(s)??0)+1);
 const middle=steps.reduce((a,b)=>a+b)/steps.length,found=new Map();
 if(chain===undefined){
  const reach=[...new Set(HEX_KEYS.map(k=>k.right*right+k.up*upRight))];
  for(const [step,n] of count)for(const r of reach)found.set(step-r,(found.get(step-r)??0)+n);
 }else for(let shift=Math.round(middle)-2*tuning.size;shift<=middle+2*tuning.size;shift++){
  const stepOf=stepsOf(tuning,{right,upRight,shift,chain}),there=new Set(HEX_KEYS.map(stepOf));found.set(shift,[...count].reduce((sum,[step,n])=>sum+(there.has(step)?n:0),0));
 }
 const most=Math.max(...found.values()),best=[...found].filter(([,n])=>n===most).map(([shift])=>shift),rooted=best.filter(s=>mod(s,tuning.size)===0);
 return (rooted.length?rooted:best).reduce((a,b)=>Math.abs(b-middle)<Math.abs(a-middle)-1e-9?b:a);
}

// ---- Which key to use --------------------------------------------------------------
// What a shape costs, in keys: one and a half for a bend in a chord or a line, two for each key of reach, and one for each
// key of the way there.
const BEND=1.5,REACH=2,BEAM=64,STARTS=8,POLISHED=3,PASSES=8;
const turn=(a,b,c)=>(b.right-a.right)*(c.up-a.up)-(b.up-a.up)*(c.right-a.right);
function cost(keys,before,line){
 if(keys.length===1)return (line.length===2&&turn(line[0],line[1],keys[0])?BEND:0)+apart(before,keys[0]);
 let bends=0,reach=0,way=apart(before,keys[0]);
 for(let i=1;i<keys.length;i++){
  way+=apart(keys[i-1],keys[i]);if(i>1&&turn(keys[i-2],keys[i-1],keys[i]))bends++;
  for(let j=0;j<i;j++)reach=Math.max(reach,apart(keys[j],keys[i]));
 }
 return BEND*bends+REACH*reach+way;
}
const home=HEX_KEYS.find(k=>k.index===MIDDLE),outward=keys=>keys.reduce((sum,k)=>sum+apart(home,k),0);
const better=(a,b)=>a.cost-b.cost||a.outward-b.outward||a.keys.reduce((d,k,i)=>d||k.index-b.keys[i].index,0);
const rated=(keys,before,line)=>({keys,cost:cost(keys,before,line),outward:outward(keys)});
/** Fingerings of one chord, the best first. A straight one is looked for on its own, however far its first two notes are. */
function shapes(choices,before,line){
 const search=lists=>{
  let beam=[[]];
  for(const list of lists)beam=beam.flatMap(keys=>list.map(k=>rated([...keys,k],before,line))).sort(better).slice(0,BEAM).map(x=>x.keys);
  return beam.map(keys=>rated(keys,before,line));
 };
 if(choices.length===1)return search(choices);
 const straight=[],seen=new Set();
 for(const a of choices[0])for(const b of choices[1]){
  if(a===b)continue;const on=choices.map(list=>list.filter(k=>!turn(a,b,k))),id=on.map(list=>list.map(k=>k.index)).join('/');
  if(!seen.has(id)&&on.every(list=>list.length))straight.push(search(on)[0]);seen.add(id);
 }
 return [...straight,...search(choices)].sort(better);
}
/**
 * One key for each pitch of a piece, the same one every time, so that repeated notes and the notes that chords share stay
 * put. `notes` are `{start,pitch}` in any order. Returns a map from the `step` of a board's note to the number of a key. A
 * pitch without a key isn't in it. Chords are kept close and straight, and a melody goes on in a line when it can.
 */
export function hexFingering(notes,board){
 const key=new Map(board.keys.map(k=>[k.index,k])),times=new Map(),slots=new Map();
 for(const {start,pitch} of notes){
  const note=board.find(pitch);if(!note)continue;const at=Math.round(start*1000);
  if(!times.has(at))times.set(at,new Set());times.get(at).add(note);
 }
 const onsets=[...times].sort((a,b)=>a[0]-b[0]).map(([,set])=>[...set].sort((a,b)=>a.step-b.step));
 for(const onset of onsets)for(const note of onset){
  if(!slots.has(note.step))slots.set(note.step,{order:slots.size,step:note.step,keys:note.keys.map(i=>key.get(i)),key:null,uses:0});slots.get(note.step).uses++;
 }
 const all=[...slots.values()],free=all.filter(s=>s.keys.length>1);if(!all.length)return new Map();
 // What each onset is played after: the lowest note of the one before it, and the line of the melody so far. Those that are
 // alike cost the same, so each kind is worked out once.
 const kinds=new Map(),parts=onsets.map(onset=>onset.map(n=>slots.get(n.step)));let line=[];
 parts.forEach((own,i)=>{
  own.before=i?parts[i-1][0]:null;own.line=own.length>1?[]:line;
  if(own.length>1)line=[];else if(line.at(-1)!==own[0])line=[...line,own[0]].slice(-2);
  const id=own.map(s=>s.order)+'/'+(own.before?.order??'')+'/'+own.line.map(s=>s.order);
  if(!kinds.has(id))kinds.set(id,{own,count:0});kinds.get(id).count++;
 });
 const chain=[...kinds.values()],touched=new Map(all.map(s=>[s,[]]));
 for(const kind of chain)for(const s of new Set([...kind.own,kind.own.before,...kind.own.line]))if(s)touched.get(s).push(kind);
 function total(list){
  let sum=0,far=0;
  for(const {own,count} of list){const keys=own.map(s=>s.key);sum+=count*cost(keys,own.before?.key??home,own.line.map(s=>s.key));far+=count*outward(keys);}
  return {sum,far};
 }
 const less=(a,b)=>a.sum<b.sum-1e-9||Math.abs(a.sum-b.sum)<=1e-9&&a.far<b.far;
 // Places to begin: in the order of the piece from each good shape of its first chord, or everything close to the note that
 // is used most.
 const starts=new Map(),keep=()=>{const keys=all.map(s=>s.key);starts.set(keys.map(k=>k.index).join(),keys);};
 for(let nth=0;nth<STARTS;nth++){
  for(const s of all)s.key=s.keys.length===1?s.keys[0]:null;
  let first=true,found=true;
  for(const own of parts){
   if(own.every(s=>s.key))continue;
   const pick=shapes(own.map(s=>s.key?[s.key]:s.keys),own.before?.key??home,own.line.map(s=>s.key))[first?nth:0];
   if(!pick){found=false;break;}
   pick.keys.forEach((k,i)=>{own[i].key??=k;});first=false;
  }
  if(found)keep();if(first)break;
 }
 const often=[...free].sort((a,b)=>b.uses-a.uses||a.order-b.order)[0];
 for(const middle of often?.keys??[]){
  const far=k=>apart(middle,k)*1000+(k.x-middle.x)**2+(k.y-middle.y)**2;
  for(const s of all)s.key=s.keys.reduce((a,b)=>far(b)<far(a)?b:a);keep();
 }
 // From the best of those, single notes and whole chords move while that makes the piece easier.
 const chords=new Map();
 for(const {own} of chain)if(own.filter(s=>s.keys.length>1).length>1){
  const id=own.map(s=>s.order).join();
  if(!chords.has(id))chords.set(id,{own,options:shapes(own.map(s=>s.keys),home,[]).slice(0,BEAM).map(x=>x.keys),list:[...new Set(own.flatMap(s=>touched.get(s)))]});
 }
 function improve(own,options,list){
  const was=own.map(s=>s.key);let best=was,least=total(list);
  for(const keys of options){own.forEach((s,i)=>{s.key=keys[i];});const now=total(list);if(less(now,least)){best=keys;least=now;}}
  own.forEach((s,i)=>{s.key=best[i];});return best!==was;
 }
 const put=keys=>all.forEach((s,i)=>{s.key=keys[i];});let result=null;
 const begin=[...starts.values()].map(keys=>{put(keys);return {keys,...total(chain)};}).sort((a,b)=>a.sum-b.sum||a.far-b.far).slice(0,POLISHED);
 for(const {keys} of begin){
  put(keys);
  for(let pass=0,moved=true;moved&&pass<PASSES;pass++){
   moved=false;
   for(const s of free)if(improve([s],s.keys.map(k=>[k]),touched.get(s)))moved=true;
   for(const {own,options,list} of chords.values())if(improve(own,options,list))moved=true;
  }
  const now=total(chain);if(!result||less(now,result))result={...now,keys:all.map(s=>s.key)};
 }
 put(result.keys);return new Map(all.map(s=>[s.step,s.key.index]));
}

// ---- Shapes of a chord ---------------------------------------------------------------
const PARTIAL=500,WIDEST=Math.max(...HEX_KEYS.flatMap(a=>HEX_KEYS.map(b=>apart(a,b))));
/**
 * The ways to play some steps of a tuning together on a board, each step in any octave: `degrees` are the steps, the root
 * first, and the shapes are `{id,keys,low,reach,places}`, the closest together first. `keys` has the number of a key for each
 * step, `low` says which of the steps is the lowest note, and `reach` is how many keys apart the farthest two are. `places` are
 * all the places on the board with the same shape, the one nearest to the middle first, which is the one in `keys`. Notes are
 * at most `reach` keys and `range` cents apart, and there are at most `most` shapes. Where none are that close, `reach` grows
 * a key at a time until some are, so steps that are on the board have a shape on it.
 */
export function hexChordShapes(board,degrees,{reach=8,range=2700,most=48}={}){
 const byDegree=new Map();for(const k of board.keys){if(!byDegree.has(k.degree))byDegree.set(k.degree,[]);byDegree.get(k.degree).push(k);}
 if(!degrees.every(d=>byDegree.has(d)))return freeze([]);
 let sets=[{keys:[],size:0}];
 for(const degree of degrees){
  const next=[];
  for(const {keys,size} of sets)for(const k of byDegree.get(degree)??[]){
   let sum=size;if(keys.every(o=>{const far=apart(o,k);sum+=far*far;return far&&far<=reach&&Math.abs(o.pitch-k.pitch)<=range;}))next.push({keys:[...keys,k],size:sum});
  }
  sets=next.length>PARTIAL*4?next.sort((a,b)=>a.size-b.size).slice(0,PARTIAL*4):next;
 }
 if(!sets.length&&reach<WIDEST)return hexChordShapes(board,degrees,{reach:reach+1,range,most});
 const shapes=new Map(),far=keys=>keys.reduce((sum,k)=>sum+Math.hypot(k.x,k.y),0);
 for(const {keys,size} of sets){
  const [first]=keys,low=keys.reduce((least,k,i)=>k.pitch<keys[least].pitch?i:least,0),id=keys.map(k=>(k.right-first.right)+','+(k.up-first.up)).join(' ')+' '+low;
  if(!shapes.has(id))shapes.set(id,{id,low,size,all:[]});shapes.get(id).all.push(keys);
 }
 return freeze([...shapes.values()].sort((a,b)=>a.size-b.size||(a.id<b.id?-1:1)).slice(0,most).map(({id,low,all})=>{
  const places=all.sort((a,b)=>far(a)-far(b)||a[0].index-b[0].index),[keys]=places;
  return freeze({id,low,reach:Math.max(...keys.flatMap(a=>keys.map(b=>apart(a,b)))),keys:freeze(keys.map(k=>k.index)),places:freeze(places.map(p=>freeze(p.map(k=>k.index))))});
 }));
}
