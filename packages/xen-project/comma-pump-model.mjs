// A comma as music. A comma pump is a progression whose roots move by simple intervals that add up to a comma: kept just, it
// ends a comma away from where it began, and in a temperament that tempers the comma out it ends where it began.
//
// The moves are the fewest consonant intervals that make the comma. Their order and the chords on them are chosen so that each chord
// shares a note with the next one, in tune, and so that they use as little of the temperament's chain as they can.
import * as m from '../xen-math/index.mjs';
import {temperamentMapping} from './temperament-key.mjs';
const freeze=Object.freeze,PRIMES=[3,5,7,11,13];
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;},mod=(a,n)=>((a%n)+n)%n;
function fail(message){throw new RangeError('Comma pump: '+message);}
/** The exponents of the odd primes: an interval without its octaves. */
function oddVector(n,d){n=BigInt(n);d=BigInt(d);return PRIMES.map(p=>{let e=0;const q=BigInt(p);while(n%q===0n){n/=q;e++;}while(d%q===0n){d/=q;e--;}return e;});}
const add=(a,b,times=1)=>a.map((x,i)=>x+times*b[i]),key=v=>v.join(),LOGS=PRIMES.map(Math.log2);
const centsOf=v=>{const x=1200*v.reduce((s,e,i)=>s+e*LOGS[i],0);return mod(x,1200);};
/** An odd vector as a ratio within an octave. */
function ratioOf(v){let n=1n,d=1n;v.forEach((e,i)=>{const p=BigInt(PRIMES[i]);if(e>0)n*=p**BigInt(e);else d*=p**BigInt(-e);});while(n<d)n*=2n;while(n>=2n*d)d*=2n;return n+'/'+d;}

/** The intervals that a root may move by: those of the odd limit of the comma's highest prime, 9 for 7. */
function movesFor(comma){
 const top=comma.findLastIndex(e=>e!==0),limit=[3,5,9,11,13][top],out=[];
 for(let a=1;a<=limit;a+=2)for(let b=1;b<=limit;b+=2){if(a===b||gcd(a,b)>1)continue;const v=oddVector(a,b);if(v.every((e,i)=>!e||i<=top&&(comma[i]||i<2)))out.push({v,cost:Math.log2(Math.max(a,b))+.1*Math.log2(a*b)});}
 return out;
}
/** Ways to add up to a vector, as lists of moves: those with the fewest first, and up to two more, a dozen of each length from the simplest. */
function* decompose(target,moves){
 const zero=PRIMES.map(()=>0),levels=[new Map([[key(zero),[{v:zero,cost:0,path:[]}]]])],EACH=3;
 const level=n=>{
  while(levels.length<=n){
   const next=new Map();
   for(const list of levels.at(-1).values())for(const at of list)moves.forEach((move,i)=>{
    if(at.path.length&&i<at.path.at(-1))return;const v=add(at.v,move.v),k=key(v),known=next.get(k)??[];known.push({v,cost:at.cost+move.cost,path:[...at.path,i]});known.sort((a,b)=>a.cost-b.cost);if(known.length>EACH)known.pop();next.set(k,known);
   });
   if(next.size>30000)return null;levels.push(next);
  }
  return levels[n];
 };
 let fewest=null;
 for(let n=1;n<=10&&(fewest===null||n<=fewest+2);n++){
  const a=level(Math.floor(n/2)),b=level(Math.ceil(n/2));if(!a||!b)return;const ways=new Map();
  for(const list of a.values())for(const y of b.get(key(add(target,list[0].v,-1)))??[])for(const x of list){const path=[...x.path,...y.path].sort((p,q)=>p-q);ways.set(path.join(),{cost:x.cost+y.cost,path});}
  if(!ways.size)continue;fewest??=n;yield [...ways.values()].sort((a,b)=>a.cost-b.cost).slice(0,12).map(w=>w.path.map(i=>moves[i].v));
 }
}

// The chords, from plain to rich: major, minor, septimal, utonal, neutral and those with 11 and 13.
const CHORDS=[['4:5:6','1/1 5/4 3/2',0],['10:12:15','1/1 6/5 3/2',.2],['6:7:9','1/1 7/6 3/2',1.2],['14:18:21','1/1 9/7 3/2',1.6],['4:6:7','1/1 3/2 7/4',2.3],['18:22:27','1/1 11/9 3/2',1.4],['26:32:39','1/1 16/13 3/2',1.8],
 ['4:5:6:7','1/1 5/4 3/2 7/4',1.5],['10:12:15:18','1/1 6/5 3/2 9/5',1.3],['60:70:84:105','1/1 7/6 7/5 7/4',2.4],['4:5:6:11','1/1 5/4 3/2 11/8',2.6],['4:6:7:11','1/1 3/2 7/4 11/8',2.8],['4:5:6:13','1/1 5/4 3/2 13/8',2.8]].map(([name,tones,cost])=>({name,cost,tones:tones.split(' ').map(t=>oddVector(...t.split('/')))}));
const made=new Map();
/**
 * The pump of a comma in a temperament that tempers it out, as `{comma,cents,drift,steps}`, or null when it would take more than ten
 * moves or no chords join them. `drift` is the cents that one round adds when it is kept just. Each of `steps` is
 * `{root,chord,move,notes}`: the root as a ratio, what it is called, how the root came here from the one before, and its notes as
 * `{ratio,just,place,periods}`, with the cents from the first root. The last chord is the first one again,
 * with the comma for its root.
 */
export function commaPump(temperament,comma){
 const id=temperament+' '+comma;if(made.has(id))return made.get(id);
 const mapping=temperamentMapping(temperament),found=/^(\d+)\/(\d+)$/.exec(comma);if(!found)fail('expected a comma such as 81/80.');
 const primes=mapping.subgroup.primes.map(Number),periods=Number(mapping.matrix[0][0]);
 if(!m.isTemperedComma(mapping,m.parseExactInterval(comma)))fail(comma+' is not tempered out here.');
 const rows=mapping.matrix.map(row=>PRIMES.map(p=>{const i=primes.indexOf(p);return i<0?0:Number(row[i]);})),inside=v=>v.every((e,i)=>!e||primes.includes(PRIMES[i]));
 const placeOf=v=>v.reduce((s,e,i)=>s+e*rows[1][i],0),turnsOf=v=>v.reduce((s,e,i)=>s+e*rows[0][i],0);
 const chords=CHORDS.filter(c=>c.tones.every(inside)),vector=oddVector(...found.slice(1));let result=null;
 if(chords.length)for(const ways of decompose(vector,movesFor(vector).filter(x=>inside(x.v)))){
  // The simplest moves that chords can be joined along, and among those the plainest chords.
  const all=ways.map(moves=>arrange(moves,chords,vector)).filter(Boolean);if(all.length){result=all.reduce((a,b)=>b.cost<a.cost-1e-9?b:a).pump;break;}
 }
 made.set(id,result);return result;

 function arrange(moves,chords,vector){
  // Each kind of move, with how often it is made. Backwards the same moves go the other way round the comma.
  const shares=new Map(),joined=(a,b,move)=>{const k=a+' '+b+' '+key(move);if(!shares.has(k))shares.set(k,chords[a].tones.some(x=>chords[b].tones.some(y=>key(x)===key(add(y,move)))));return shares.get(k);};
  let best=null;
  for(const way of [1,-1]){
   const kinds=[...new Map(moves.map(v=>[key(v),v.map(x=>x*way||0)])).entries()].map(([k,v])=>({v,times:moves.filter(x=>key(x)===k).length}));
   for(let first=0;first<chords.length;first++){
    const memo=new Map(),own=chords[first].tones.map(placeOf),middle=(Math.min(...own)+Math.max(...own))/2,
     cost=(i,root)=>chords[i].cost+.25*Math.max(...chords[i].tones.map(t=>Math.abs(placeOf(add(root,t))-middle)));
    const go=(left,chord,root)=>{
     if(left.every(n=>!n))return chord===first?{cost:0,path:[]}:null;
     const k=left.join()+'|'+chord;if(memo.has(k))return memo.get(k);let found=null;const last=left.reduce((a,b)=>a+b)===1;
     kinds.forEach(({v},i)=>{
      if(!left[i])return;const next=left.map((n,j)=>n-(i===j)),to=add(root,v);
      for(let c=0;c<chords.length;c++){if(last&&c!==first||!joined(chord,c,v))continue;const rest=go(next,c,to);if(!rest)continue;const total=rest.cost+(last?0:cost(c,to));if(!found||total<found.cost-1e-9)found={cost:total,path:[{move:v,chord:c},...rest.path]};}
     });
     memo.set(k,found);return found;
    };
    const zero=PRIMES.map(()=>0),found=go(kinds.map(k=>k.times),first,zero);if(!found)continue;const total=found.cost+2*cost(first,zero);
    // Of two that are as good, the one that falls, as 81/80 does in the best-known one.
    if(!best||total<best.cost-1e-9||total<best.cost+1e-9&&way*sizeOf(vector)<0)best={cost:total,path:found.path,first,way};
   }
  }
  if(!best)return null;
  const zero=PRIMES.map(()=>0),walk=[{root:zero,chord:best.first,move:null}];for(const {move,chord} of best.path)walk.push({root:add(walk.at(-1).root,move),chord,move});
  const tuning=m.constrainedWeilEuclideanTuning(mapping).generatorsCents;
  const [over,under]=found.slice(1),home=best.way>0?comma:under+'/'+over;
  const steps=walk.map(({root,chord,move},i)=>{
   // A bass on the root below, and the chord above it, each note in the octave that keeps it near the others. Octaves are chosen where the
   // temperament has the notes, so that the last chord is laid out like the first one and only the drift is left between them.
   const near=(v,low)=>{const at=placeOf(v)*tuning[1]+turnsOf(v)*tuning[0],up=Math.ceil((low-at)/1200-1e-6);return note(v,up);};
   const tones=chords[chord].tones;
   return freeze({root:i===walk.length-1?home:ratioOf(root),chord:chords[chord].name,move:move&&ratioOf(move),notes:freeze([near(root,-1000),...tones.map(t=>near(add(root,t),300))].sort((a,b)=>a.just-b.just))});
  });
  return {cost:best.cost,pump:freeze({comma,cents:Math.abs(sizeOf(vector)),drift:best.way*sizeOf(vector),steps:freeze(steps)})};
 }
 function note(v,octaves){return freeze({ratio:ratioOf(v),just:1200*(v.reduce((s,e,i)=>s+e*LOGS[i],0)+octaves),place:placeOf(v),periods:turnsOf(v)+octaves*periods});}
}
/** The cents of a comma without its octaves, which can be below zero. */
const sizeOf=v=>{const c=centsOf(v);return c>600?c-1200:c;};
/**
 * The notes of some rounds of a pump, as `{chord,onset,length,cents,place,periods}` in chords from the start. `cents` are from the
 * first root: kept just, where every round adds the drift, or with the `period` and `generator` of a tuning in cents.
 */
export function pumpNotes(pump,{rounds=1,tuning=null}={}){
 if(!Number.isInteger(rounds)||rounds<1||rounds>8)fail('1 to 8 rounds.');
 const out=[],count=pump.steps.length-1;
 for(let r=0;r<rounds;r++)pump.steps.forEach((step,i)=>{
  if(i===count&&r<rounds-1)return;   // the next round begins with it
  for(const n of step.notes)out.push(freeze({chord:i===count?0:i,onset:r*count+i,length:1,cents:tuning?n.place*tuning.generator+n.periods*tuning.period:n.just+r*pump.drift,place:n.place,periods:n.periods}));
 });
 return freeze(out);
}
