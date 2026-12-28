// What a panel for choosing a tuning shows: the rings of a horogram, just ratios on a lattice, and the
// sizes at which a chain of generators is a MOS. Ratios are exact; places on a picture are ordinary numbers, in
// cents or in steps of the lattice.
import * as m from '../xen-math/index.mjs';
import {JI_PRESETS,centsOf,parsePeriod,periodText,chainMos} from './tuning-rail-model.mjs';
const freeze=Object.freeze;

// ---- Just intonation -----------------------------------------------------
function read(ratio){
 const found=/^(\d+)\/(\d+)$/.exec(ratio);if(!found||BigInt(found[2])===0n||BigInt(found[1])===0n)throw RangeError('Expected a ratio, e.g. 5/4.');
 return [BigInt(found[1]),BigInt(found[2])];
}
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
/** The same pitch class within one octave, in lowest terms. */
function octave([n,d]){while(n<d)n*=2n;while(n>=2n*d)d*=2n;const g=gcd(n,d);return n/g+'/'+d/g;}
/** Octave-reduced ratios without repeats, from low to high. */
function simplest(ratios){
 return [...new Set(ratios.map(r=>octave(read(r))))].sort((a,b)=>{const [n,d]=read(a),[p,q]=read(b),x=n*q-p*d;return x<0n?-1:x>0n?1:0;});
}
const preset=(id,label)=>freeze({id,label,ratios:freeze(simplest(JI_PRESETS.find(p=>p.id===id).ratios.split(' ')))});
const set=(id,label,ratios)=>freeze({id,label,ratios:freeze(ratios.split(' '))});
/** Sets of ratios within an octave to start from: `{id,label,ratios}`. */
export const RATIO_SETS=freeze([
 preset('5-limit','5-limit'),preset('7-limit','7-limit'),
 preset('harmonics-8','Harmonics'),preset('subharmonics-8','Subharmonics'),
 preset('pythagorean','Pythagorean'),
 set('hexany','Hexany','1/1 7/6 5/4 35/24 5/3 7/4'),
 set('diamond-7','7-limit diamond','1/1 8/7 7/6 6/5 5/4 4/3 7/5 10/7 3/2 8/5 5/3 12/7 7/4'),
 set('diamond-11','11-limit diamond','1/1 12/11 11/10 10/9 9/8 8/7 7/6 6/5 11/9 5/4 14/11 9/7 4/3 11/8 7/5 10/7 16/11 3/2 14/9 11/7 8/5 18/11 5/3 12/7 7/4 16/9 9/5 20/11 11/6')
]);
// Kraig Grady's coordinates for Erv Wilson's lattice, with one step of 3 as the unit: 3 across, 5 up, and
// diagonals for 7, 11 and 13.
const DIRECTIONS=freeze({3:[1,0],5:[0,1],7:[.325,.275],11:[-.35,.45],13:[-.2,.1]}),PRIMES=[3,5,7,11,13];
function place(ratio){
 let [n,d]=read(ratio),x=0,y=0;const powers={};
 for(const p of [2,...PRIMES]){const q=BigInt(p);let e=0;while(n%q===0n){n/=q;e++;}while(d%q===0n){d/=q;e--;}powers[p]=e;if(p>2){x+=e*DIRECTIONS[p][0];y+=e*DIRECTIONS[p][1];}}
 return n===1n&&d===1n?{x,y,powers}:null;
}
/**
 * Octave-reduced ratios up to the 13-limit on a lattice: `{nodes:[{ratio,x,y,chosen}],edges:[{prime,from,to}]}`, or
 * null for others. Up to `room` ratios, those one step of 3 or 5 away are there too, not chosen.
 */
export function ratioLattice(ratios,{room=14}={}){
 const chosen=simplest(ratios),nodes=new Map();
 for(const ratio of chosen){const at=place(ratio);if(!at)return null;nodes.set(ratio,{...at,ratio,chosen:true});}
 const step=(ratio,p,up)=>{const [n,d]=read(ratio);return octave(up?[n*p,d]:[n,d*p]);};
 if(chosen.length<=room)for(const ratio of chosen)for(const p of [3n,5n])for(const up of [true,false]){const next=step(ratio,p,up);if(!nodes.has(next))nodes.set(next,{...place(next),ratio:next,chosen:false});}
 const edges=[];for(const {ratio} of nodes.values())for(const prime of PRIMES){const to=step(ratio,BigInt(prime),true);if(nodes.has(to))edges.push(freeze({prime,from:ratio,to}));}
 return freeze({nodes:freeze([...nodes.values()].map(({ratio,x,y,chosen})=>freeze({ratio,x,y,chosen}))),edges:freeze(edges)});
}
/** The set with a ratio added, or taken out if it is there. 1/1 stays, and so does a second note. */
export function toggleRatio(ratios,ratio){
 const list=simplest(ratios),[one]=simplest([ratio]);
 if(!list.includes(one))return freeze(simplest([...list,one]));
 return freeze(one==='1/1'||list.length<3?list:list.filter(r=>r!==one));
}

// ---- MOS and chains of generators ----------------------------------------
const mod=(a,n)=>((a%n)+n)%n;
/** The notes of a chain within its period, in cents from low to high. */
export function chainCents(generator,period,count,down=0){
 const g=centsOf(parsePeriod(generator)),p=centsOf(parsePeriod(period));
 return freeze(Array.from({length:count},(_,i)=>{const c=mod((i-down)*g,p);return p-c<1e-6?0:c;}).sort((a,b)=>a-b));
}
/**
 * The generator nearest a number of cents, to about a cent, as text for tuningSpec. It is a power of the period itself,
 * such as 3^(5/12) in 3/1, so that the notes of its chain can be compared exactly.
 */
export function generatorNear(cents,period){
 const p=parsePeriod(period),whole=centsOf(p),parts=Math.max(1,Math.round(whole));
 return periodText(m.powerIntervalValue(p,m.BigRational.from(BigInt(Math.round(cents/whole*parts)),BigInt(parts))));
}
/**
 * Wilson's horogram: every MOS that a generator makes in a period, from two notes outwards, as
 * `{count,large,small,equal,label,cents}`. It ends with equal steps, or when a step is under `smallest` cents.
 */
export function horogram(generator,period,{rings=7,notes=60,smallest=6}={}){
 const p=parsePeriod(period),{levels,equalDivision}=chainMos(parsePeriod(generator),p,notes),out=[];
 for(const {count,large,small,s} of levels){
  if(out.length===rings)return freeze(out);
  out.push(freeze({count,large,small,equal:false,label:large+'L '+small+'s',cents:chainCents(generator,period,count)}));
  if(s<smallest)return freeze(out);
 }
 if(equalDivision>1&&out.length<rings)out.push(freeze({count:equalDivision,large:equalDivision,small:0,equal:true,label:equalDivision+' equal',cents:freeze(Array.from({length:equalDivision},(_,i)=>i*centsOf(p)/equalDivision))}));
 return freeze(out);
}
/** The sizes from five notes up at which a temperament preset is a MOS, with the preset's own and those that have a name. */
export function temperamentSizes(preset,{notes=46}={}){
 const sizes=horogram(preset.generator,preset.period??'2/1',{rings:12,notes}).map(r=>r.count).filter(n=>n>=5);
 return freeze([...new Set([...sizes,preset.count,...(preset.scales??[]).map(s=>s.count)])].sort((a,b)=>a-b));
}
