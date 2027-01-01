// What a temperament is called, and the mapping behind a name. One of XenCore's catalogue has its key there. Any other is
// spelled out, as in `own:2.3.5:1,0,-4/0,1,4`, so that a name alone is enough to make the tuning again. A project saves the
// mapping itself, so neither kind needs anything new in the file.
import * as m from '../xen-math/index.mjs';
const made=new Map(),named=new Map();
function fail(message){throw new RangeError('Temperament: '+message);}
const isPrime=n=>{if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;};
/** The mapping of a key, of the catalogue or spelled out. */
export function temperamentMapping(key){
 if(!key.startsWith('own:'))return m.catalogMapping(key);
 if(!made.has(key)){
  const found=/^own:(\d{1,2}(?:\.\d{1,2}){1,7}):(-?\d{1,6}(?:,-?\d{1,6})*)\/(-?\d{1,6}(?:,-?\d{1,6})*)$/.exec(key);if(!found)fail('unknown temperament '+key.slice(0,80)+'.');
  const primes=found[1].split('.').map(Number),rows=[found[2],found[3]].map(row=>row.split(',').map(BigInt));
  if(primes.some((p,i)=>!isPrime(p)||i&&p<=primes[i-1])||rows.some(r=>r.length!==primes.length)||rows[1][0]!==0n||rows[0][0]<1n||rows[1].every(x=>x===0n))fail('this is not a mapping of a period and a generator.');
  const mapping=m.createMapping(m.createPrimeBasis(primes.map(BigInt)),rows);made.set(key,mapping);
 }
 return made.get(key);
}
/** The key of a mapping of a period and a generator over primes, or null for another. */
export function temperamentKey(mapping){
 const primes=mapping.subgroup.basis.map(v=>/^(\d+):1\/1$/.exec(m.intervalValueKey(v))?.[1]);if(primes.includes(undefined)||mapping.rank!==2)return null;
 const own='own:'+primes.join('.')+':'+mapping.matrix.map(row=>row.join(',')).join('/');
 if(!named.has(own)){
  const known=m.TEMPERAMENT_CATALOG.find(t=>t.basis.join('.')===primes.join('.')&&t.mapping.every((row,i)=>row.every((x,j)=>mapping.matrix[i][j]===x)))?.key;
  let key=known??own;try{temperamentMapping(key);}catch{key=null;}named.set(own,key);
 }
 return named.get(own);
}

// ---- Names and commas of those that have none -----------------------------------------------
const cents=r=>m.evaluateIntervalValueCents(r);
/** A few simple commas that say the same as the mapping: the ones it has, made as short as adding and taking away can. */
function simpleCommas(mapping){
 const primes=mapping.subgroup.primes.map(Number),logs=primes.map(Math.log2),long=row=>row.reduce((sum,x,i)=>sum+Math.abs(Number(x))*logs[i],0);
 const rows=m.temperamentKernelBasis(mapping).map(row=>[...row]);
 for(let changed=true,turns=0;changed&&turns<2000;turns++){
  changed=false;
  for(let i=0;i<rows.length;i++)for(let j=0;j<rows.length;j++){
   if(i===j)continue;
   // The best multiple is near the one that brings the two closest in this measure.
   const a=rows[i].map((x,k)=>Number(x)*logs[k]),b=rows[j].map((x,k)=>Number(x)*logs[k]),near=Math.round(a.reduce((s,x,k)=>s+x*b[k],0)/b.reduce((s,x)=>s+x*x,0));
   for(const n of new Set([near,near-1,near+1,1,-1])){if(!n)continue;const next=rows[i].map((x,k)=>x-BigInt(n)*rows[j][k]);if(long(next)<long(rows[i])-1e-9){rows[i]=next;changed=true;break;}}
  }
 }
 return rows.sort((a,b)=>long(a)-long(b)).map(row=>{
  const value=m.intervalFromSubgroupCoordinates(mapping.subgroup,row),up=cents(value)<0?row.map(x=>-x):row;
  let n=1n,d=1n;up.forEach((x,i)=>{if(x>0n)n*=BigInt(primes[i])**x;else d*=BigInt(primes[i])**-x;});return n+'/'+d;
 });
}
const about=new Map();
/** `{name,commas,primes,periods}` of a temperament of one's own, called after two equal divisions that have it, as in 19 & 31. */
export function describeOwn(key){
 if(!about.has(key)){
  const mapping=temperamentMapping(key),primes=mapping.subgroup.primes.map(Number),basis=m.createPrimeBasis(primes.map(BigInt)),edos=m.supportingEdos(mapping,120n).filter(n=>n>4n);
  let name='Own';
  search:for(let j=1;j<Math.min(edos.length,24);j++)for(let i=0;i<j;i++){const both=m.joinVals([m.patentVal(edos[i],basis),m.patentVal(edos[j],basis)]);if(both.rank===2&&m.mappingsEquivalent(both,mapping)){name=edos[i]+' & '+edos[j];break search;}}
  about.set(key,Object.freeze({name,commas:Object.freeze(simpleCommas(mapping)),primes:Object.freeze(primes),periods:Number(mapping.matrix[0][0])}));
 }
 return about.get(key);
}

// ---- Making one ------------------------------------------------------------------------------
const PRIMES=[2,3,5,7,11,13];
/** One that the catalogue has is taken from there, so that it has its name. Otherwise the generator is the one below half a period. */
function settle(mapping){
 const primes=mapping.subgroup.primes.join('.');
 const known=m.TEMPERAMENT_CATALOG.find(t=>t.basis.join('.')===primes&&m.mappingsEquivalent(m.catalogMapping(t.key),mapping));if(known)return known.key;
 return temperamentKey(m.minGeneratorForm(mapping,m.constrainedWeilEuclideanTuning(mapping)).mapping)??fail('its numbers are too large.');
}
function readComma(text){
 const found=/^(\d{1,40})[/:](\d{1,40})$/.exec(text);if(!found)fail('write commas as ratios, such as 81/80, and not '+text.slice(0,30)+'.');
 let [n,d]=[BigInt(found[1]),BigInt(found[2])];if(n<1n||d<1n||n===d)fail(text+' is not a comma.');
 const exponents=PRIMES.map(p=>{let e=0;const q=BigInt(p);while(n%q===0n){n/=q;e++;}while(d%q===0n){d/=q;e--;}return e;});
 if(Math.abs(1200*(Math.log2(Number(found[1]))-Math.log2(Number(found[2]))))>150)fail(text+' is too wide for a comma.');
 if(n!==d)fail(text+' has a prime above '+PRIMES.at(-1)+'.');return {text:found[1]+'/'+found[2],exponents};
}
const KNOWN=[...new Set(m.TEMPERAMENT_CATALOG.flatMap(t=>t.commas))];
/**
 * What tempering out some commas makes, over 2 and the primes in them, from text such as `81/80 126/125`:
 *
 * - `{kind:'temperament',key}` when a period and a generator are left
 * - `{kind:'more',missing,commas}` when more are needed, with some that would do
 * - `{kind:'equal',divisions}` when only one equal division is left
 *
 * It throws when the octave itself would be tempered out, or for something that is no comma.
 */
export function temperamentFromCommas(text){
 const words=String(text).trim().split(/[\s,;&]+/).filter(Boolean);if(!words.length)fail('write a comma, such as 81/80.');if(words.length>8)fail('at most eight commas.');
 const list=words.map(readComma),used=PRIMES.map((p,i)=>i===0||list.some(c=>c.exponents[i]));
 // A comma of one prime, such as 128/125 or 256/243, is meant within the 5-limit.
 if(used.filter(Boolean).length===2)used[used[1]?2:1]=true;
 const at=c=>c.exponents.filter((_,i)=>used[i]).map(BigInt),primes=PRIMES.filter((_,i)=>used[i]),basis=m.createPrimeBasis(primes.map(BigInt));
 if(m.matrixRank(list.map(at))>=primes.length)fail('together these temper out the octave.');
 const mapping=m.mappingFromCommas(basis,list.map(at));
 if(mapping.matrix[0][0]===0n||mapping.matrix.every(row=>row[0]===0n))fail('together these temper out the octave.');
 if(mapping.rank===1)return Object.freeze({kind:'equal',divisions:Math.abs(Number(mapping.matrix[0][0]))});
 if(mapping.rank===2)return Object.freeze({kind:'temperament',key:settle(mapping)});
 // Known commas over the same primes that take one more away, from the simplest.
 const commas=KNOWN.map(readComma).filter(c=>c.exponents.every((e,i)=>!e||used[i])&&m.mappingFromCommas(basis,[...list.map(at),at(c)]).rank<mapping.rank).sort((a,b)=>a.text.length-b.text.length||parseInt(a.text)-parseInt(b.text)).map(c=>c.text);
 return Object.freeze({kind:'more',missing:mapping.rank-2,commas:Object.freeze(commas.slice(0,8))});
}
/** The temperament that two equal divisions have in common over the primes up to one, as in 12 & 19 up to 5: 5, 7, 11 or 13. */
export function temperamentFromEqual(a,b,prime=5){
 for(const n of [a,b])if(!Number.isInteger(n)||n<1||n>311)fail('equal divisions are whole numbers up to 311.');
 if(![5,7,11,13].includes(prime))fail('the prime limit is 5, 7, 11 or 13.');
 const basis=m.createPrimeBasis(PRIMES.filter(p=>p<=prime).map(BigInt)),both=m.joinVals([a,b].map(n=>m.patentVal(BigInt(n),basis)));
 if(both.rank!==2)fail(a+' and '+b+' are the same up to '+prime+'.');return settle(both);
}
