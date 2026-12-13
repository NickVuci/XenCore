// B.03.5d.1: exact pitch context wire codec. No native-event or UI persistence.
import * as m from '../xen-math/index.mjs';
import {record,array,string,identity,number,integer,bigintString,strictParseJSON,checkedJSON,at,reject} from './strict-json.mjs';
import {tuningConstruction,readConstructedTuning,mosWire,readMos} from './construction-codec.mjs';
const LEGACY_FORMAT='xen-pitch-context-v1';
export const PITCH_CONTEXT_FORMAT='xen-pitch-context-v2';
const one=()=>m.parseIntervalValueKey('');
const key=m.intervalValueKey;
const maybeKey=v=>v===null?null:key(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const maxKey=1048576;
function unique(rows,select,path){const seen=new Set();for(const x of rows){const id=select(x);if(seen.has(id))reject('DUPLICATE',path,'duplicate identity.');seen.add(id);}return rows;}
function valueReader(){
 const cache=new Map();
 return (s,path)=>{
  string(s,maxKey,path);
  if(!cache.has(s))cache.set(s,at(path,()=>m.parseIntervalValueKey(s)));
  return cache.get(s);
 };
}
function readPeriod(p,read,path){return p===null?null:read(p,path);}
function readMembers(rows,read,path,labels=false){
 return unique(array(rows,512,path,1).map((x,i)=>{
  const p=path+'['+i+']';record(x,['id','interval'],labels?['label']:[],p);
  return {id:identity(x.id,p+'.id'),interval:read(x.interval,p+'.interval'),...(own(x,'label')?{label:string(x.label,256,p+'.label')}:{})};
 }),x=>x.id,path);
}
function readTuning(t,read,path,v2){
 record(t,['id','rootHz','period','members'],v2?['construction']:[],path);
 const tuning=at(path,()=>m.createTuningReference({id:identity(t.id,path+'.id'),rootHz:number(t.rootHz,path+'.rootHz'),
  period:readPeriod(t.period,read,path+'.period'),members:readMembers(t.members,read,path+'.members',true)}));
 return own(t,'construction')?at(path,()=>readConstructedTuning(tuning,t.construction,read,path)):tuning;
}
function readScale(s,read,path,v2){
 record(s,['kind','scaleId','recipe','transpose','modeRootDegreeId'],[],path);
 const id=identity(s.scaleId,path+'.scaleId'),r=s.recipe,p=path+'.recipe';
 if(!r||typeof r!=='object')reject('FIELDS',p,'missing recipe.');
 let base;
 if(r.kind==='intervals'){
  record(r,['kind','period','members'],v2?['mos']:[],p);
  base=at(p,()=>m.createExactScale({id,period:readPeriod(r.period,read,p+'.period'),members:readMembers(r.members,read,p+'.members')}));
  if(own(r,'mos'))base=at(p,()=>readMos(base,r.mos,read,p));
 }else if(r.kind==='tuning'){
  record(r,['kind','tuning','memberIds'],v2?['mos']:[],p);
  const t=readTuning(r.tuning,read,p+'.tuning',v2),ids=unique(array(r.memberIds,512,p+'.memberIds',1).map((x,i)=>identity(x,p+'.memberIds['+i+']')),x=>x,p+'.memberIds');
  base=at(p,()=>m.createScaleFromTuning(id,t,ids));
  if(own(r,'mos'))base=at(p,()=>readMos(base,r.mos,read,p,{t,ids}));
 }else if(r.kind==='generator'){
  record(r,['kind','period','generator','seed','start','count'],[],p);
  const start=bigintString(r.start,21,p+'.start');
  base=at(p,()=>m.createGeneratorScale({id,period:readPeriod(r.period,read,p+'.period'),generator:read(r.generator,p+'.generator'),
   seed:read(r.seed,p+'.seed'),start,count:integer(r.count,1,512,p+'.count')}));
 }else if(r.kind==='temperament'){
  record(r,['kind','period','subgroup','mapping','generators','members'],[],p);
  const basis=array(r.subgroup,16,p+'.subgroup',1).map((x,i)=>read(x,p+'.subgroup['+i+']'));
  const matrix=array(r.mapping,16,p+'.mapping',1).map((row,i)=>array(row,16,p+'.mapping['+i+']',1).map((x,j)=>bigintString(x,128,p+'.mapping['+i+']['+j+']')));
  const gens=array(r.generators,16,p+'.generators',1).map((x,i)=>read(x,p+'.generators['+i+']'));
  base=at(p,()=>{const subgroup=m.createTemperamentSubgroup(basis),mapping=m.createRegularTemperamentMapping(subgroup,matrix),tuning=m.createTemperamentGeneratorTuning(mapping,gens);
   return m.createScaleFromTemperament({id,period:readPeriod(r.period,read,p+'.period'),tuning,members:readMembers(r.members,read,p+'.members')});});
 }else reject('KIND',p,'unknown scale recipe.');
 base=at(path,()=>m.transposeExactScale(base,read(s.transpose,path+'.transpose')));
 return s.modeRootDegreeId===null?base:at(path,()=>m.createExactScaleMode(base,identity(s.modeRootDegreeId,path+'.modeRootDegreeId')));
}
// Caller owns the aggregate budget, including envelope validation later.
function usesConstructions(wire){
 return wire.references.some(({source:s})=>s.construction||s.recipe?.mos||s.recipe?.tuning?.construction);
}
function decodeWire(wire,read=valueReader()){
 if(wire===null)return null;
 record(wire,['format','roots','references'],[],'$.pitchContext');
 const v2=wire.format===PITCH_CONTEXT_FORMAT;
 if(!v2&&wire.format!==LEGACY_FORMAT)reject('VERSION','$.pitchContext.format','unsupported pitch context version.');
 const roots=unique(array(wire.roots,64,'$.pitchContext.roots').map((r,i)=>{
  const p='$.pitchContext.roots['+i+']';record(r,['id','hz'],[],p);const hz=number(r.hz,p+'.hz');
  if(hz<=0)reject('NUMBER',p+'.hz','root must be positive.');return {id:identity(r.id,p+'.id'),hz};
 }),r=>r.id,'$.pitchContext.roots'),byId=new Map(roots.map(r=>[r.id,r.hz]));
 const bindings=[];
 const refs=unique(array(wire.references,32,'$.pitchContext.references').map((r,i)=>{
  const p='$.pitchContext.references['+i+']';record(r,['id','rootId','source'],[],p);
  const id=identity(r.id,p+'.id'),rootId=identity(r.rootId,p+'.rootId'),hz=byId.get(rootId),s=r.source,sp=p+'.source';
  if(hz===undefined)reject('DEPENDENCY',p+'.rootId','unknown root.');
  if(!s||typeof s!=='object')reject('FIELDS',sp,'missing source.');
  bindings.push({referenceId:id,rootId});
  if(s.kind==='tuning'){
   record(s,['kind','tuningId','period','origin','members'],v2?['construction']:[],sp);
   const t=readTuning({id:s.tuningId,rootHz:hz,period:s.period,members:s.members,...(own(s,'construction')?{construction:s.construction}:{})},read,sp,v2);
   return at(sp,()=>m.createTuningPitchReference(id,t,read(s.origin,sp+'.origin')));
  }
  if(s.kind==='scale')return at(sp,()=>m.createScalePitchReference(id,readScale(s,read,sp,v2),hz));
  reject('KIND',sp,'unknown reference source.');
 }),r=>r.id,'$.pitchContext.references');
 if(v2&&!usesConstructions(wire))reject('VERSION','$.pitchContext.format','v2 requires a construction recipe.');
 return at('$.pitchContext',()=>m.createPitchIdentityContext(roots,m.createPitchReferenceCollection(refs),bindings));
}
function members(t){return t.members.map(x=>({id:x.id,interval:key(x.interval),...(x.label===undefined?{}:{label:x.label})}));}
function tuningWire(t){return {id:t.id,rootHz:t.rootHz,period:maybeKey(t.period),members:members(t),...tuningConstruction(t)};}
function scaleWire(input){
 const mode=own(input,'scale'),base=mode?input.scale:input,rows=base.degrees.flatMap(d=>d.provenance),first=rows[0];
 if(!first||rows.some(r=>r.kind!==first.kind))reject('PROVENANCE','$.pitchContext','unsupported heterogeneous scale provenance.');
 const period=maybeKey(base.period),sourceMembers=()=>rows.map(r=>({id:r.id,interval:key(r.source)}));
 let recipe;
 if(first.kind==='interval')recipe={kind:'intervals',period,members:sourceMembers(),...mosWire(base)};
 else if(first.kind==='tuning')recipe={kind:'tuning',tuning:tuningWire(first.tuning),memberIds:rows.map(r=>r.memberId),...mosWire(base)};
 else if(first.kind==='generator'){
  const ordered=rows.slice().sort((a,b)=>a.exponent<b.exponent?-1:a.exponent>b.exponent?1:0);
  recipe={kind:'generator',period,generator:key(first.generator),seed:key(first.seed),start:String(ordered[0].exponent),count:rows.length};
 }else if(first.kind==='temperament'){
  const t=first.realization.tuning;
  recipe={kind:'temperament',period,subgroup:t.mapping.subgroup.basis.map(key),mapping:t.mapping.matrix.map(row=>row.map(String)),generators:t.generators.map(key),members:sourceMembers()};
 }else reject('PROVENANCE','$.pitchContext','unsupported source recipe.');
 return {kind:'scale',scaleId:base.id,recipe,transpose:key(base.origin),modeRootDegreeId:mode?input.rootDegreeId:null};
}
function wireFromContext(context){
 if(context===null)return null;
 at('$.pitchContext',()=>m.resolveMusicalPitch(context,m.absolutePitchIdentity(0)));
 const wire={format:LEGACY_FORMAT,roots:context.roots.map(r=>({id:r.id,hz:r.hz})),references:context.collection.references.map(r=>{
  const rootId=context.bindings.find(b=>b.referenceId===r.id).rootId;
  const s=r.source,source=s.kind==='tuning'?{kind:'tuning',tuningId:s.tuning.id,period:maybeKey(s.tuning.period),origin:key(r.origin),members:members(s.tuning),...tuningConstruction(s.tuning)}:scaleWire(s.scale);
  return {id:r.id,rootId,source};
 })};
 if(usesConstructions(wire))wire.format=PITCH_CONTEXT_FORMAT;
 return wire;
}
// Compare all public structural provenance, not merely the sounded inventory.
// Repeated shared objects are visited only once per pair. Root binding order is
// semantically unordered; references and their member/degree order are not.
function equivalent(a,b,seen=new WeakMap()){
 m.chargeSymbolicDocumentWork('termWork',1);
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 let partners=seen.get(a);if(!partners){partners=new WeakSet();seen.set(a,partners);}if(partners.has(b))return true;partners.add(b);
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&equivalent(a[k],b[k],seen));
}
function contextEquivalent(a,b){
 return a===null||b===null?a===b:equivalent(a.roots,b.roots)&&equivalent(a.collection,b.collection)&&
  a.bindings.length===b.bindings.length&&a.bindings.every(x=>b.bindings.some(y=>x.referenceId===y.referenceId&&x.rootId===y.rootId));
}
export function decodePitchContext(input){return at('$.pitchContext',()=>m.withSymbolicDocumentBudget(()=>decodeWire(strictParseJSON(input))));}
export function encodePitchContext(context){
 return at('$.pitchContext',()=>m.withSymbolicDocumentBudget(()=>{
  const wire=wireFromContext(context),text=checkedJSON(wire),rebuilt=decodeWire(strictParseJSON(text));
  if(!contextEquivalent(context,rebuilt))reject('PROVENANCE','$.pitchContext','source recipe cannot reconstruct full context losslessly.');
  return text;
 }));
}
// Stage-local internal boundary for envelope: strict parsed data only, not a
// playable document. All context source reconstruction remains budgeted.
export function withDecodedPitchContextWire(wire,operation){
 return at('$.pitchContext',()=>m.withSymbolicDocumentBudget(()=>{const read=valueReader();return operation(decodeWire(wire,read),read);}));
}
