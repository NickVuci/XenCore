// Every chord of a temperament, from its mapping alone: the sets of notes in which any two are an interval of an odd limit. A
// note is a place in the chain of generators, and a part of the octave where the period is one (chord-place.mjs), so octaves, inversions and transpositions don't count. Each chord gets the
// simplest ratios that its notes can be, a name, and the commas that it needs.
import * as m from '../xen-math/index.mjs';
import {atHome,generatorsOf,noteAt,noteLess,sizeOf} from './chord-place.mjs';
const freeze=Object.freeze;
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;},lcm=(a,b)=>a*b/gcd(a,b),odd=n=>{while(n%2===0)n/=2;return n;};
const text=([n,d])=>n+'/'+d;
/** A ratio in lowest terms within an octave. */
function fold(n,d){while(n<d)n*=2;while(n>=2*d)d*=2;const g=gcd(n,d);return [n/g,d/g];}
const over=([a,b],[c,d])=>fold(a*d,b*c);
const MOST=2500,LIMITS=[15,11,9,7,5];

function intervalsOf(primes,limit,placeOf,periods){
 const fits=n=>{for(const p of primes)while(n%p===0)n/=p;return n===1;},list=[],bySteps=new Map(),at=new Map();
 for(let a=3;a<=limit;a+=2)for(let b=1;b<a;b+=2){
  if(gcd(a,b)!==1||!fits(a)||!fits(b))continue;
  const r=a===5&&b===3?[6,5]:fold(a,b),place=placeOf(r);if(!place)continue;   // an interval that is nothing here has no two notes
  for(const [x,p] of [[r,place],[fold(r[1],r[0]),noteLess(0,place,periods)]]){if(!at.has(p))at.set(p,[]);at.get(p).push(x);}
  const steps=sizeOf(place,periods),known=bySteps.get(steps);
  if(known){known.also??=text(r);continue;}
  const own={index:list.length,ratio:text(r),also:null,steps,place,prime:Math.max(...primes.filter(p=>a%p===0||b%p===0))};list.push(own);bySteps.set(own.steps,own);
 }
 return {list,at,rank:new Map(list.map(i=>[i.steps,i.index]))};
}
/** All sets of three and more notes, from 0 up, in which any two are allowed, each once. Null when there are more than `most`. */
function sets(allowed,most,periods){
 // In one place there are two ways from part to part, and both are up.
 const up=[...new Set([...allowed].flatMap(n=>{const back=noteLess(0,n,periods);return back>0?[n,back]:[n];}))].sort((a,b)=>a-b),out=[],seen=new Set();
 const keep=set=>{const {notes}=periods===1?{notes:set}:atHome(set,periods),id=notes.join();if(!seen.has(id)){seen.add(id);out.push(notes);}};
 const grow=(set,rest)=>{if(set.length>2)keep(set);if(out.length>most)return false;return rest.every((x,i)=>grow([...set,x],rest.slice(i+1).filter(y=>allowed.has(sizeOf(noteLess(y,x,periods),periods)))));};
 return grow([0],up)?out.sort((a,b)=>a.length-b.length):null;
}
/** The simplest ratios over a root for these places, with the commas between them: as few as can be, and those the simplest. */
function readChord(rel,at,consonant,periods){
 let best=null;const chosen=[],height=([n,d])=>odd(n)*odd(d);
 const go=(i,commas,cost,size)=>{
  if(best&&(cost>best.cost||cost===best.cost&&size>=best.size))return;
  if(i===rel.length){best={ratios:[...chosen],commas:new Set(commas),cost,size};return;}
  for(const r of rel[i]?at.get(rel[i])??[]:[[1,1]]){
   const more=[];
   for(let j=0;j<i;j++){
    const q=over(r,chosen[j]);if(q[0]===q[1]*1||consonant.has(text(q)))continue;
    // What it would be as an interval of the limit, and how far that is from it.
    more.push((at.get(noteLess(rel[i],rel[j],periods))??[]).map(c=>{let [n,d]=over(q,c);if(n*n>2*d*d)[n,d]=fold(d*2,n);const g=gcd(n,d);return [n/g,d/g];}).sort((a,b)=>a[0]*a[1]-b[0]*b[1])[0]);
   }
   chosen.push(r);go(i+1,[...commas,...more.map(text)],cost+more.length,size+height(r));chosen.pop();
  }
 };
 go(0,[],0,0);return best;
}
/** Whole numbers for the core and for what they can say, and ratios for the rest, which is above the core, as in 4:5:6:7/3:15/8. */
function nameOf(ratios,core){
 const first=core.map(i=>ratios[i][1]).reduce(lcm),top=Math.max(...core.map(i=>ratios[i][0]/ratios[i][1]));
 const parts=ratios.map(([n,d],i)=>{
  if(!core.includes(i)&&n/d<top)n*=2;const g=gcd(n,d),x=first*n/d;return {text:Number.isInteger(x)?String(x):n/g+'/'+d/g,ratio:n/g+'/'+d/g,size:n/d,i};
 });
 return parts.sort((a,b)=>a.size-b.size);
}
/**
 * The chords of a mapping of rank 2 whose period is the octave or an equal part of it: `{limit,intervals,kinds,chords,byId}`, with chords and intervals as in
 * chord-catalogue-model.mjs. It takes the largest odd limit up to 15 that has at most 2,500 of them.
 */
export function searchChords(mapping){
 const primes=mapping.subgroup.basis.map(v=>Number(m.intervalValueToRational(v).num)),basis=m.createPrimeBasis(primes.map(BigInt)),periods=Number(mapping.matrix[0][0]);
 const placeOf=([n,d])=>{const [part,place]=m.mapMonzo(mapping,m.toMonzoInBasis(m.parseFraction(n+'/'+d),basis)).map(Number);return noteAt(place,part,periods);};
 const from=(a,b)=>noteLess(a,b,periods),rankOf=(a,b)=>rank.get(sizeOf(from(a,b),periods)),home=notes=>atHome(notes,periods).notes.join('-');
 let limit,intervals,found=null;
 for(limit of LIMITS){intervals=intervalsOf(primes,limit,placeOf,periods);found=sets(new Set(intervals.list.map(i=>i.steps)),MOST,periods);if(found)break;}
 const {list,at,rank}=intervals,consonant=new Set([...at.values()].flat().map(text));
 // Which intervals three notes have, from the simplest. One that is there twice, like the 3/2 in 8:9:12, counts once.
 const triple=(p,t)=>{const own=[...new Set([[1,0],[2,0],[2,1]].map(([a,b])=>rankOf(p[t[a]],p[t[b]])))].sort((a,b)=>a-b);while(own.length<3)own.push(list.length);return own;};
 const cores=new Map();
 /** A triad as `{root,cost}`: the root is the lower note of its simplest interval, and the cost says how simply it can be written. */
 function coreOf(p){
  const id=p.map(x=>from(x,p[0])).join();
  if(!cores.has(id)){
   const simple=list[Math.min(...[[1,0],[2,0],[2,1]].map(([a,b])=>rankOf(p[a],p[b])))],[root]=[[0,1],[0,2],[1,2],[1,0],[2,0],[2,1]].find(([a,b])=>from(p[b],p[a])===simple.place);
   const rest=[0,1,2].filter(i=>i!==root),read=readChord([root,...rest].map(i=>from(p[i],p[root])),at,consonant,periods);cores.set(id,{root,simple,cost:read.cost*1000+read.ratios.map(r=>r[1]).reduce(lcm)});
  }
  return cores.get(id);
 }
 const made=(found??[]).map(places=>{
  // The core is the simplest three notes in it.
  let core=null,score=null;
  for(let i=0;i<places.length;i++)for(let j=i+1;j<places.length;j++)for(let k=j+1;k<places.length;k++){
   const s=[...triple(places,[i,j,k]),coreOf([places[i],places[j],places[k]]).cost],d=score?s.map((x,n)=>x-score[n]).find(Boolean)??0:-1;if(d<0){score=s;core=[i,j,k];}
  }
  const {root:at0,simple}=coreOf(core.map(i=>places[i])),root=places[core[at0]];
  const rel=places.map(p=>from(p,root)),order=[...core,...places.keys()].filter((x,i,all)=>all.indexOf(x)===i).sort((a,b)=>(rel[b]===0)-(rel[a]===0));
  const read=readChord(order.map(i=>rel[i]),at,consonant,periods),ratioAt=new Map(order.map((i,n)=>[i,read.ratios[n]])),ratios=places.map((_,i)=>ratioAt.get(i));
  const parts=nameOf(ratios,core),has=Array(list.length).fill(0);for(let i=0;i<places.length;i++)for(let j=0;j<i;j++)has[rankOf(places[i],places[j])]++;
  const just=read.cost===0,commas=[...read.commas].sort((a,b)=>Number(a.split('/')[0])-Number(b.split('/')[0]));
  let kind=commas.join(' and ');
  if(just){const down=ratios.map(r=>r[1]).reduce(lcm),odds=ratios.map(([n,d])=>odd(n*down/d)),g=odds.reduce(gcd),up=odds.map(n=>n/g),top=up.reduce(lcm),a=Math.max(...up),b=Math.max(...up.map(n=>top/n));kind=a<b?'otonal':a>b?'utonal':'ambitonal';}
  const powers=parts.map(p=>places[p.i]),middle=core.map(i=>places[i]);
  return {id:places.join('-'),name:parts.map(p=>p.text).join(':'),ratios:freeze(parts.map(p=>p.ratio)),score:freeze(score),
   powers:freeze(powers),size:places.length,periods,span:generatorsOf(places.at(-1),periods),kind,commas:freeze(commas),just,limit,has:freeze(has),family:simple.ratio,core:home(middle),
   inCore:freeze(powers.map(p=>middle.includes(p))),mirror:home(places.map(p=>from(0,p))),title:null,titleFrom:null};
 });
 const often=new Map();for(const c of made)if(!c.just)often.set(c.kind,(often.get(c.kind)??0)+1);
 const kinds=freeze(['otonal','utonal','ambitonal',...[...often].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(([k])=>k)]);
 // By their cores, from simple to complex, and then by the number of notes, just before tempered.
 made.sort((a,b)=>a.score.map((x,i)=>x-b.score[i]).find(Boolean)??(a.core<b.core?-1:a.core>b.core?1:a.size-b.size||b.just-a.just||a.span-b.span||(a.id<b.id?-1:1)));
 const chords=freeze(made.map(({score,...c},index)=>freeze({...c,index})));
 return freeze({limit,intervals:freeze(list.map(freeze)),kinds,chords,byId:new Map(chords.map(c=>[c.id,c]))});
}
