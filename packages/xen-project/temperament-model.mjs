// A temperament, one of its tunings, and a scale of it, as three separate choices. The temperament is a mapping from
// XenCore's catalogue: which intervals are one and the same. A tuning is a size for its period and its generator. A scale is a
// run of the chain of generators. A project stores all three as one chain, and what they are called is read back from it, so
// nothing about how a tuning was found has to be saved.
//
// Because a note is a place in the chain, it stays the same note in every tuning of its temperament. placeNotes() finds the
// places, and the `place` command puts the notes on them again after a change.
import * as m from '../xen-math/index.mjs';
import {realizePitchContourProject,isPitchAnchoredContour} from '../xen-music/index.mjs';
import {temperamentMapping,describeOwn} from './temperament-key.mjs';
import {TEMPERAMENT_PRESETS,centsOf,chainMos,namedScale,parsePeriod} from './tuning-rail-model.mjs';
import {readTracks,trackOf} from './tracks-document.mjs';
const freeze=Object.freeze,mod=(a,n)=>((a%n)+n)%n;
const key=text=>m.intervalValueKey(parsePeriod(text));
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
function fail(message){throw new RangeError('Temperament: '+message);}

// ---- Temperaments ----------------------------------------------------------
// The ones to offer first, with the mapping that reaches furthest among those in common use.
const FIRST=['septimal','superpyth','mavila','porcupine11','magic11','pajara11','orwell11','miracle11'];
const plain=name=>name.replace(/ \(.*\)$/,'').replace(/^Septimal meantone$/,'Meantone');
const entries=new Map(m.TEMPERAMENT_CATALOG.map(t=>[t.key,freeze({key:t.key,name:plain(t.name),fullName:t.name,commas:freeze([...t.commas]),
 primes:freeze(t.basis.map(Number)),periods:Number(t.mapping[0][0]),first:FIRST.includes(t.key),scales:t.key==='miracle11'?TEMPERAMENT_PRESETS.find(p=>p.id==='miracle').scales:null})]));
/** Every temperament of the catalogue, those to offer first at the start: `{key,name,fullName,commas,primes,periods,first,scales}`. */
export const TEMPERAMENTS=freeze([...FIRST.map(k=>entries.get(k)),...[...entries.values()].filter(t=>!t.first)]);
/** One of them, or one of your own by its key from temperamentFromCommas() or temperamentFromEqual(), or null. */
export function findTemperament(id){
 if(!entries.has(id)&&String(id).startsWith('own:')){let t=null;try{const own=describeOwn(id);t=freeze({key:id,...own,fullName:own.name,first:false,scales:null,own:true});}catch{}entries.set(id,t);}
 return entries.get(id)??null;
}
function entry(id){const t=findTemperament(id);if(!t)fail('unknown temperament '+id+'.');return t;}

// ---- Tunings -----------------------------------------------------------------
// A size that was worked out is kept to a ten-thousandth of a cent, as a power of two. Pure and equal ones are exact.
const sized=cents=>'2^('+Math.round(cents*10000)+'/12000000)';
const octavePart=q=>q===1?'2/1':'2^(1/'+q+')';
/** The intervals of an odd limit that a mapping has, as exact values, without their inversions. */
function limitIntervals(primes,limit){
 const out=[],fits=n=>{for(const p of primes)while(n%p===0)n/=p;return n===1;};
 for(let a=3;a<=limit;a+=2)for(let b=1;b<a;b+=2)if(gcd(a,b)===1&&fits(a)&&fits(b))out.push(m.parseExactInterval(a+'/'+b));
 return out;
}
const limitOf=primes=>({3:9,5:5,7:9,11:11,13:15})[primes.at(-1)]??primes.at(-1);
const PURE=['3/2','5/4','6/5','7/4','7/6','7/5','11/8','13/8'];
const known=new Map();
/**
 * The tunings to offer for a temperament, as `{id,group,label,title,period,generator,cents,divisions}`. `group` is 'best', 'equal' or
 * 'pure'. `period` and `generator` are exact text, and `cents` is the size of the generator. Equal divisions go up to 99 notes in the octave.
 */
export function temperamentTunings(id){
 if(known.has(id))return known.get(id);
 const t=entry(id),mapping=temperamentMapping(id),pure=octavePart(t.periods),out=[],seen=new Set();
 const add=(group,name,label,title,period,generator,divisions=null)=>{
  const same=key(period)+'|'+m.intervalValueKey(m.parseExactInterval(generator));if(seen.has(same))return;seen.add(same);
  out.push(freeze({id:name,group,label,title,period,generator,cents:centsOf(m.parseExactInterval(generator)),divisions}));
 };
 const [p,g]=m.weilEuclideanTuning(mapping).generatorsCents,list=limitIntervals(t.primes,limitOf(t.primes)),limit=limitOf(t.primes)+'-odd limit';
 add('best','cwe','CWE','Best over all intervals, with pure octaves',pure,sized(m.constrainedWeilEuclideanTuning(mapping).generatorsCents[1]));
 add('best','we','WE','Best over all intervals, with the octave stretched or squeezed too',sized(p),sized(g));
 add('best','minimax','Minimax','The smallest largest error in the '+limit,pure,sized(m.minimaxTuning(mapping,list).generatorsCents[1]));
 add('best','least-squares','LS','Least squares: the smallest squared errors in the '+limit,pure,sized(m.targetLeastSquaresTuning(mapping,list).generatorsCents[1]));
 for(const n of m.supportingEdos(mapping,99n)){
  const steps=m.edGeneratorSteps(mapping,m.patentVal(n,mapping.subgroup).entries);
  // 62 has the same secor as 31, and is not another tuning.
  if(!steps||n<5n||gcd(Math.abs(Number(steps.generator)),Number(steps.period))!==1)continue;
  add('equal',n+'-edo',String(n),n+'-EDO',pure,'2^('+steps.generator+'/'+n+')',Number(n));
 }
 for(const ratio of PURE){
  const value=m.parseExactInterval(ratio);let at;try{at=m.mapTemperamentInterval(mapping,value).generatorCoordinates;}catch{continue;}
  if(at[1]===0n)continue;
  // The interval without its periods, shared among its generators.
  const rest=m.divideIntervalValues(value,m.powerIntervalValue(parsePeriod(pure),m.BigRational.from(at[0])));
  add('pure',ratio,ratio,'Pure '+ratio,pure,m.formatExactInterval(m.powerIntervalValue(rest,m.BigRational.from(1n,at[1]))));
 }
 const result=freeze(out);known.set(id,result);return result;
}
/** A tuning with a generator of your own, in cents, and pure octaves. */
export function ownTuning(id,cents){
 const t=entry(id),period=1200/t.periods;if(!(cents>0&&cents<period))fail('the generator must be between 0 and '+Number(period.toFixed(2))+' cents.');
 const generator=sized(cents);return freeze({id:'own',group:'own',label:'Own',title:'Your own generator',period:octavePart(t.periods),generator,cents:centsOf(m.parseExactInterval(generator)),divisions:null});
}
/** Which tuning these sizes are, read back from the sizes alone. */
export function identifyTuning(id,period,generator){
 const g=m.intervalValueKey(m.parseExactInterval(generator)),p=key(period);
 return temperamentTunings(id).find(x=>key(x.period)===p&&m.intervalValueKey(m.parseExactInterval(x.generator))===g)??
  freeze({id:'own',group:'own',label:'Own',title:'Your own generator',period,generator,cents:centsOf(m.parseExactInterval(generator)),divisions:null});
}
/** How far a tuning is from each prime's simplest interval: `[{ratio,cents}]`, with the error in cents. */
export function tuningErrors(id,{period,generator}){
 const t=entry(id),mapping=temperamentMapping(id),p=centsOf(parsePeriod(period)),g=centsOf(m.parseExactInterval(generator)),out=[];
 for(const [prime,ratio] of [[3,'3/2'],[5,'5/4'],[7,'7/4'],[11,'11/8'],[13,'13/8']]){
  if(!t.primes.includes(prime))continue;const value=m.parseExactInterval(ratio),[a,b]=m.mapTemperamentInterval(mapping,value).generatorCoordinates;
  out.push(freeze({ratio,cents:Number(a)*p+Number(b)*g-centsOf(value)}));
 }
 return freeze(out);
}

// ---- Scales --------------------------------------------------------------------
/** How far along the chain the notes of 4:5:6 and 10:12:15 over the root are, as `[lowest,highest]`, or null without prime 5. */
function triads(id){
 const mapping=temperamentMapping(id);
 try{const [f,t,s]=['3/2','5/4','6/5'].map(r=>Number(m.mapTemperamentInterval(mapping,m.parseExactInterval(r)).generatorCoordinates[1]));
  return {major:[Math.min(0,f,t),Math.max(0,f,t)],both:[Math.min(0,f,t,s),Math.max(0,f,t,s)]};}catch{return null;}
}
/** How many notes of a chain go below the root, so that it has both triads when they fit, or else the major one, in the middle. */
export function scaleBelow(id,count){
 const named=namedScale(entry(id),count);if(named)return named.down;
 const own=triads(id);if(!own)return 0;
 if(own.both[1]-own.both[0]<count)return -own.both[0];
 const extra=count-1-(own.major[1]-own.major[0]);return extra<0?0:-own.major[0]+Math.floor(extra/2);
}
/** The sizes of chain that are a MOS in a tuning, from five notes in the octave up, with those that have a name. In notes of one period. */
export function scaleCounts(id,{period,generator},{notes=46}={}){
 const t=entry(id),{levels}=chainMos(m.parseExactInterval(generator),parsePeriod(period),notes),sizes=levels.filter(l=>l.s>4).map(l=>l.count).filter(n=>n*t.periods>=5);
 return freeze([...new Set([...sizes,...(t.scales??[]).map(s=>s.count)])].sort((a,b)=>a-b));
}
/** The scale to begin with: the smallest MOS that has both triads on its root, if that is no more than 24 notes in the octave. */
export function usualCount(id){
 const t=entry(id),sizes=scaleCounts(id,temperamentTunings(id)[0]).filter(n=>n*t.periods<=24),own=triads(id);
 return sizes.find(n=>own&&own.both[1]-own.both[0]<n)??sizes.at(-1)??5;
}
/** What tuningSpec() and planRail() take for a temperament, a tuning of it and a number of notes in the period. */
export function temperamentValues(id,tuning,count,down=scaleBelow(id,count)){
 return freeze({family:'temperament',mappingKey:id,preset:'custom',period:tuning.period,generator:tuning.generator,count,down});
}

// ---- Notes keep their place -------------------------------------------------------
const placeOf=id=>{const found=/^g-(neg-)?(\d+)$/.exec(id);return found?Number(found[2])*(found[1]?-1:1):null;};
const nameOf=place=>place<0?'g-neg-'+-place:'g-'+place;
const NEAR=.1;
function chainOf(ref){
 const chain=ref?.source?.kind==='tuning'?m.chainConstruction(ref.source.tuning):null;if(!chain?.mapping||ref.origin.terms.length)return null;
 const period=centsOf(chain.period),generator=chain.generator.terms.length?centsOf(chain.generator):0;
 const members=ref.members.map(x=>({id:x.id,place:placeOf(x.id),cents:x.interval.terms.length?centsOf(x.interval):0}));
 // How many periods were taken off each place to bring it into the first one.
 const turns=new Map(members.map(x=>[x.place,Math.round((x.place*generator-x.cents)/period)]));
 return {chain,period,generator,members,turns};
}
/** Whether two tunings are of one temperament, so that a place in the one is the same note in the other. A longer mapping counts as the same where both have it. */
export function sameTemperament(a,b){
 const x=chainOf(a)?.chain.mapping,y=chainOf(b)?.chain.mapping;if(!x||!y)return false;
 const n=Math.min(x.subgroup.dimension,y.subgroup.dimension);
 return x.rank===y.rank&&Array.from({length:n},(_,i)=>i).every(i=>m.equalIntervalValues(x.subgroup.basis[i],y.subgroup.basis[i])&&x.matrix.every((row,r)=>row[i]===y.matrix[r][i]));
}
/**
 * Where notes are in the chain of a tuning: `[{id,places,root}]`, with a `{place,periods}` for each point of a note. A note that is
 * tied to a member is at that member's place, also where several share its pitch. One that isn't on the tuning is left out.
 */
export function placeNotes(document,ref,ids){
 const chain=chainOf(ref);if(!chain)return freeze([]);
 const {period,members,turns}=chain,wanted=new Set(ids),tracks=readTracks(document.tracks),tied=new Map(document.project.events.filter(isPitchAnchoredContour).map(e=>[e.id,e])),out=[];
 // Of several places on one pitch, the nearest to the root is meant.
 const sorted=[...members].sort((a,b)=>Math.abs(a.place)-Math.abs(b.place));
 for(const e of realizePitchContourProject(document.project).events){
  if(!wanted.has(e.id))continue;
  const own=trackOf(tracks,e.id).rootHz??ref.rootHz,apart=own!==ref.rootHz,root=m.hzToPitch(own);
  const at=e.pitchCurve.map(({pitch})=>{
   const over=pitch-root,anchor=tied.get(e.id),hold=anchor?.pitchAnchor.kind==='degree'&&anchor.pitchAnchor.position.referenceId===ref.id?members.find(x=>x.id===anchor.pitchAnchor.position.memberId):null;
   const on=x=>{const off=mod(over-x.cents+period/2,period)-period/2;return Math.abs(off)<NEAR;},found=hold&&on(hold)?hold:sorted.find(on);
   return found?freeze({place:found.place,periods:Math.round((over-found.cents)/period)-turns.get(found.place)}):null;
  });
  if(!at.includes(null))out.push(freeze({id:e.id,places:freeze(at),root:apart?root:null}));
 }
 return freeze(out);
}
/**
 * The `place` command that puts notes on the same places of another tuning. A note of one pitch is tied to its place, so that
 * it is still that note after a tuning in which two places sound alike. Glides, and notes of a track with a root of its own, get their pitches.
 */
export function placeCommand(notes,ref){
 const own=chainOf(ref);if(!own)fail('expected a tuning of a temperament.');
 const {period,generator,turns}=own,base=m.hzToPitch(ref.rootHz);
 return freeze({kind:'place',notes:freeze(notes.map(({id,places,root})=>{
  const [first]=places,steady=places.every(p=>p.place===first.place&&p.periods===first.periods);
  if(steady&&root===null&&turns.has(first.place))return freeze({id,identity:m.degreePitchIdentity({referenceId:ref.id,memberId:nameOf(first.place),periodIndex:BigInt(first.periods+turns.get(first.place))})});
  return freeze({id,pitches:freeze(places.map(p=>(root??base)+p.place*generator+p.periods*period))});
 }))});
}
