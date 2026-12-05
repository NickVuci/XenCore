import {BigRational} from '../../core/bigRational';
import {InvariantViolationError} from '../../core/errors';
import {ExactIntervalValue,intervalValueKey,compareIntervalValues,composeIntervalValues,divideIntervalValues,equalIntervalValues} from '../../core/intervalValue';
import {ExactScale,ExactScaleMode,exactScalePeriod,exactScaleSteps} from '../exactScale';
import {reduceIntervalValueToPeriod} from '../../tuning/reference';
 export type ExactScaleInput=ExactScale|ExactScaleMode;
export interface SpecificIntervalOccurrence {readonly interval:ExactIntervalValue;readonly count:number;readonly starts:readonly number[];}
export interface GenericIntervalSpectrum {readonly distance:number;readonly specific:readonly SpecificIntervalOccurrence[];}
export interface ScaleGeneratorWitness {readonly generator:ExactIntervalValue;readonly startDegreeId:string;readonly degreeIds:readonly string[];readonly genericDistance:number|null;} 
export const SCALE_ANALYSIS_LIMITS=Object.freeze({pairs:65536,terms:262144,comparisons:524288,equivalenceWork:262144});
function saFail(s : string ) : never {throw new InvariantViolationError('Scale analysis: '+s);}
function saGcd(a : number ,b : number ){while(b){const r=a%b;a=b;b=r;}return a;}
function saSame(a : readonly string[] ,b : readonly string[] ){return a.length===b.length&&a.every((x,i)=>x===b[i]);}
function saMinimal(keys : readonly string[] ){for(let k=1;k<=keys.length;k++)if(keys.length%k===0&&keys.every((x,i)=>x===keys[i%k]))return k;return keys.length;}
export function exactGenericIntervalSpectra(s : ExactScaleInput ) : readonly GenericIntervalSpectrum[] {
 const period=exactScalePeriod(s),n=s.degrees.length,cyclic=period!==null;
 if((cyclic?n*(n-1):n*(n-1)/2)>SCALE_ANALYSIS_LIMITS.pairs)saFail('pair work limit exceeded.');
 let terms=0,comparisons=0;
 const result : GenericIntervalSpectrum[] =[];
 for(let d=1;d<n;d++){
  const groups=new Map <string,{interval:ExactIntervalValue;starts:number[]}> ();
  for(let i=0;i<(cyclic?n:n-d);i++){
   const j=i+d;
   let interval=divideIntervalValues(s.degrees[j%n] ! .interval,s.degrees[i] ! .interval);
   if(j>=n)interval=composeIntervalValues(interval,period ! );
   if((terms+=interval.terms.length)>SCALE_ANALYSIS_LIMITS.terms)saFail('interval term work limit exceeded.');
   const key=intervalValueKey(interval),g=groups.get(key);
   if(g)g.starts.push(i);else groups.set(key,{interval,starts:[i]});
  }
  const specific=Array.from(groups.values()).sort((a,b)=>{
   if(++comparisons>SCALE_ANALYSIS_LIMITS.comparisons)saFail('comparison work limit exceeded.');
   return compareIntervalValues(a.interval,b.interval);
  }).map(g=>Object.freeze({interval:g.interval,count:g.starts.length,starts:Object.freeze(g.starts)}));
  result.push(Object.freeze({distance:d,specific:Object.freeze(specific)}));
 }
 return Object.freeze(result);
}
function saWitness(s : ExactScaleInput ,spectra : readonly GenericIntervalSpectrum[] ,wellFormed : boolean ) : ScaleGeneratorWitness|null {
 const n=s.degrees.length;if(n<2)return null;
 const groups=new Map <string,{interval:ExactIntervalValue;edges:[number,number][]}> ();
 for(const row of spectra)for(const item of row.specific){
  if(wellFormed&&(saGcd(row.distance,n)!==1||item.count<n-1))continue;
  const key=intervalValueKey(item.interval)+(wellFormed?':'+row.distance:'');
  let g=groups.get(key);if(!g){g={interval:item.interval,edges:[]};groups.set(key,g);}
  for(const i of item.starts)g.edges.push([i,(i+row.distance)%n]);
 }
 for(const g of groups.values()){
  if(g.edges.length<n-1)continue;
  const next=new Map(g.edges),incoming=new Set(g.edges.map(e=>e[1]));
  const start=g.edges.length===n?0:Array.from({length:n},(_,i)=>i).find(i=>!incoming.has(i));
  if(start===undefined)continue;
  const order : number[] =[],seen=new Set <number> ();let p : number|undefined =start;
  while(p!==undefined&&!seen.has(p)&&order.length<n){seen.add(p);order.push(p);p=next.get(p);}
  if(order.length!==n)continue;
  const d=(order[1] ! -order[0] ! +n)%n;
  return Object.freeze({generator:g.interval,startDegreeId:s.degrees[start] ! .id,degreeIds:Object.freeze(order.map(i=>s.degrees[i] ! .id)),genericDistance:order.slice(1).every((j,i)=>(j-order[i] ! +n)%n===d)?d:null});
 }
 return null;
}
export function analyzeExactScale(s : ExactScaleInput ){
 const period=exactScalePeriod(s),periodic=period!==null,n=s.degrees.length,spectra=exactGenericIntervalSpectra(s),steps=exactScaleSteps(s);
 const keys=steps.map(x=>intervalValueKey(x.interval)),adjacent=new Set(keys).size;
 let maximum=0,total=0,constant=true,proper=true,strict=true,previous : ExactIntervalValue|undefined ;
 const seen=new Set <string> ();
 for(const row of spectra){
  maximum=Math.max(maximum,row.specific.length);total+=row.specific.length;
  const minimum=row.specific[0] ! .interval;
  if(previous!==undefined){const c=compareIntervalValues(previous,minimum);if(c>0)proper=false;if(c>=0)strict=false;}
  previous=row.specific[row.specific.length-1] ! .interval;
  for(const v of row.specific){const key=intervalValueKey(v.interval);if(seen.has(key))constant=false;seen.add(key);}
 }
 const myhill=periodic?n>=2&&spectra.every(row=>row.specific.length===2):null;
 const mos=periodic?n>=2&&adjacent===2&&maximum===2:null;
 const word=periodic?saMinimal(keys):null;
 const generator=periodic?saWitness(s,spectra,false):null,well=periodic?saWitness(s,spectra,true):null;
 let notation : string|null =null;
 if(adjacent===1)notation=keys.length+'L 0s';
 else if(adjacent===2){
  const sizes=Array.from(new Map(steps.map(x=>[intervalValueKey(x.interval),x.interval])).values()).sort(compareIntervalValues);
  const large=intervalValueKey(sizes[1] ! ),count=keys.filter(k=>k===large).length;
  notation=count+'L '+(keys.length-count)+'s';
 }
 const mean=BigRational.from(BigInt(total),BigInt(spectra.length||1));Object.freeze(mean);
 return Object.freeze({cardinality:n,periodic,spectra,adjacentVariety:adjacent,maximumVariety:maximum,meanVariety:mean,isMyhill:myhill,isMos:mos,isStrictMos:myhill,isMultiMos:periodic?mos===true&&word!==null&&word<n:null,isEqualStep:keys.length>0&&adjacent===1,isWellFormed:periodic?n>=2&&well!==null:null,generator,wellFormedGenerator:well,isConstantStructure:constant,isProper:proper,isStrictlyProper:strict,minimalWordLength:word,notation});
}
function saReferenceKeys(s : ExactScaleInput ){
 const period=exactScalePeriod(s);
 return s.degrees.map(d=>{const absolute=composeIntervalValues(s.origin,d.interval);return intervalValueKey(period===null?absolute:reduceIntervalValueToPeriod(absolute,period).remainder);}).sort();
}
export function compareExactScaleGeometry(a : ExactScaleInput ,b : ExactScaleInput ){
 const ap=exactScalePeriod(a),bp=exactScalePeriod(b),samePeriod=ap===null?bp===null:bp!==null&&equalIntervalValues(ap,bp);
 const sameOrderedValues=samePeriod&&saSame(a.degrees.map(d=>intervalValueKey(d.interval)),b.degrees.map(d=>intervalValueKey(d.interval)));
 const x=exactScaleSteps(a).map(d=>intervalValueKey(d.interval)),y=exactScaleSteps(b).map(d=>intervalValueKey(d.interval)),offsets : number[] =[];
 const sameCount=a.degrees.length===b.degrees.length;
 if(samePeriod&&sameCount){
  if(ap===null){if(saSame(x,y))offsets.push(0);}
  else{if(x.length*x.length>SCALE_ANALYSIS_LIMITS.equivalenceWork)saFail('equivalence work limit exceeded.');
   for(let k=0;k<x.length;k++)if(x.every((v,i)=>v===y[(i+k)%y.length]))offsets.push(k);}
 }
 const root=(s : ExactScaleInput )=>'rootDegreeId' in s?s.degrees.findIndex(d=>d.id===s.rootDegreeId):0;
 return Object.freeze({samePeriod,sameOrderedValues,sameRootedShape:samePeriod&&sameCount&&saSame(x,y)&&root(a)===root(b),sameReferenceCollection:samePeriod&&sameCount&&saSame(saReferenceKeys(a),saReferenceKeys(b)),transpositionEquivalent:offsets.length>0,rotationOffsets:Object.freeze(ap===null?[]:offsets)});
}
