// Metre presets, subdivisions and a constant tempo (B.07.2). No DOM, no IO.
// They own at most one reference grid, `main` (the established quick grid ID),
// and never rewrite other grids. Everything is read back from the canonical
// document; edits are expressed as existing native commands ({kind:'tempo'} or
// {kind:'rhythm'}) and committed by the caller.
import {createConstantTempoMap,createReferenceGrid,createGroupedReferenceGrid,equalReferenceLevel,
 subdivideReferenceLevel,appendReferenceSubdivision,withReferenceCollectionGrid,serializeReferenceGrid} from '../xen-rhythm/index.mjs';
import {asReferenceCollection} from './rhythm-document.mjs';
const freeze=Object.freeze;
export const MAIN_GRID='main';
// Canonical beat is shown as a quarter note (B07-D04 a): BPM always counts
// canonical beats. Compound metres show their felt pulse; they never relabel
// the beat, so one BPM number means one speed in every metre.
export const METRES=freeze([
 freeze({id:'free',label:'Free'}),
 freeze({id:'2/4',label:'2/4',pulses:2}),
 freeze({id:'3/4',label:'3/4',pulses:3}),
 freeze({id:'4/4',label:'4/4',pulses:4}),
 freeze({id:'5/4',label:'5/4 (3+2)',pulseBeats:'1',groups:[3,2]}),
 freeze({id:'6/8',label:'6/8',pulseBeats:'1/2',groups:[3,3],felt:'3/2'}),
 freeze({id:'7/8',label:'7/8 (2+2+3)',pulseBeats:'1/2',groups:[2,2,3]})
]);
export const SUBDIVISIONS=freeze([
 freeze({id:'none',label:'None'}),
 freeze({id:'2',label:'÷2',count:2}),
 freeze({id:'3',label:'÷3',count:3}),
 freeze({id:'4',label:'÷4',count:4}),
 freeze({id:'swing',label:'Swing 2:1',weights:['2','1']})
]);
const metre=id=>{const m=METRES.find(x=>x.id===id);if(!m)throw new RangeError('Unknown metre.');return m;};
const subdivision=id=>{const s=SUBDIVISIONS.find(x=>x.id===id);if(!s)throw new RangeError('Unknown subdivision.');return s;};

/** Exact grid for a metre preset and subdivision, built only from existing constructors. */
export function presetGrid(metreId,subId='none'){
 const m=metre(metreId),s=subdivision(subId);
 if(m.id==='free')throw new RangeError('Free time has no grid.');
 let g;
 if(m.pulses){
  // Identical to the established "Set grid" construction (pulse = one beat).
  const pulse=equalReferenceLevel(m.pulses,m.pulses,{id:'pulse',parentId:'cycle'});
  g=createReferenceGrid({period:m.pulses,levels:[pulse]});
  if(s.count)return createReferenceGrid({period:m.pulses,levels:[pulse,subdivideReferenceLevel(g,'pulse',{id:'subdivision',weights:Array(s.count).fill(1)})]});
 }else{
  const total=m.groups.reduce((a,b)=>a+b,0);
  g=createGroupedReferenceGrid({pulses:Array(total).fill(m.pulseBeats),groups:m.groups});
  if(s.count)return appendReferenceSubdivision(g,'pulse',{id:'subdivision',count:s.count});
 }
 return s.weights?appendReferenceSubdivision(g,'pulse',{id:'subdivision',weights:s.weights}):g;
}
const recognised=new WeakMap();
let presetKeys=null;
function presetTable(){
 if(!presetKeys){presetKeys=new Map();for(const m of METRES)if(m.id!=='free')for(const s of SUBDIVISIONS)presetKeys.set(serializeReferenceGrid(presetGrid(m.id,s.id)),freeze({metre:m.id,subdivision:s.id}));}
 return presetKeys;
}
/** The rail's reading of grid `main`: null (absent), a preset match, or {custom:true}. */
export function readMain(rhythm){
 const entry=asReferenceCollection(rhythm).grids.find(e=>e.id===MAIN_GRID);
 if(!entry)return null;
 if(recognised.has(entry.grid))return recognised.get(entry.grid);
 const found=presetTable().get(serializeReferenceGrid(entry.grid))??freeze({custom:true});
 recognised.set(entry.grid,found);return found;
}

// ---- Exact number text --------------------------------------------------
/** Accept an exact integer, fraction or terminating decimal; return canonical-ready text. */
export function exactNumberText(text){
 if(typeof text!=='string')throw new RangeError('Enter a number.');
 const t=text.trim();
 if(/^\d+(\.\d+)?$/.test(t)&&t.length<=64){
  const [i,f='']=t.split('.');if(!f)return i;
  const n=BigInt(i+f),d=10n**BigInt(f.length),g=gcd(n,d);return (n/g)+'/'+(d/g);
 }
 if(/^\d+\/\d+$/.test(t)&&t.length<=128)return t;
 throw new RangeError('Enter a positive number or fraction, for example 120, 120.5 or 241/2.');
}
function gcd(a,b){while(b){[a,b]=[b,a%b];}return a;}
/** Compact display of an exact rational string: 120/1 -> 120, 241/2 -> 120.5, 1/3 -> 1/3. */
export function formatExact(value){
 const s=String(value),m=/^(-?\d+)\/(\d+)$/.exec(s);
 if(!m)return s;
 const n=BigInt(m[1]),d=BigInt(m[2]);
 if(d===1n)return String(n);
 let r=d,twos=0,fives=0;while(r%2n===0n){r/=2n;twos++;}while(r%5n===0n){r/=5n;fives++;}
 const digits=Math.max(twos,fives);
 if(r!==1n||digits>6)return s;
 const scale=10n**BigInt(digits),num=n*scale/d,neg=num<0n,abs=neg?-num:num,str=abs.toString().padStart(digits+1,'0');
 return (neg?'-':'')+str.slice(0,-digits)+'.'+str.slice(-digits);
}
export function isConstantMap(map){return !!map&&map.points.length===1;}

// ---- Commands -----------------------------------------------------------
/**
 * Quick tempo. Returns null for a no-op, else {command,confirm}. `confirm`
 * names the variable map that would be replaced (B07-D21).
 */
export function planTempo(doc,text){
 const map=createConstantTempoMap(exactNumberText(text)),old=doc.project.tempoMap;
 if(old&&JSON.stringify(old)===JSON.stringify(map))return null;
 const command=freeze({kind:'tempo',tempoMap:map});
 return freeze({command,confirm:old&&old.points.length>1?'Replace the '+old.points.length+'-point tempo map with ♩ = '+formatExact(map.points[0].bpm)+'?':null,label:'Set constant tempo'});
}
/**
 * Quick metre/subdivision on grid `main` only. Without a tempo map the grid and
 * a constant tempo are set together as ONE edit (B07-D13). Returns null for a
 * no-op, else {command,confirm,label}; `confirm` is set when a custom `main`
 * would be replaced.
 */
export function planMetre(doc,metreId,subId,bpmText){
 if(metreId==='free')return null;
 const grid=presetGrid(metreId,subId),c=asReferenceCollection(doc.rhythm),current=c.grids.find(e=>e.id===MAIN_GRID);
 if(current&&serializeReferenceGrid(current.grid)===serializeReferenceGrid(grid)&&doc.project.tempoMap)return null;
 const rhythm=withReferenceCollectionGrid(c,MAIN_GRID,grid);
 const command=doc.project.tempoMap?{kind:'rhythm',rhythm}:{kind:'rhythm',rhythm,tempoMap:createConstantTempoMap(exactNumberText(bpmText))};
 const read=readMain(doc.rhythm),levels=current?['cycle',...current.grid.levels.map(l=>l.id)].join(', '):'';
 return freeze({command:freeze(command),label:'Set main grid',
  confirm:read?.custom?'Replace the custom main grid (levels '+levels+') with '+metre(metreId).label+(subId==='none'?'':' '+subdivision(subId).label)+'? Other grids are kept.':null});
}

// ---- Names --------------------------------------------------------------
/** The name of what readMain() found: `4/4`, `7/8 ÷2`, `Custom`, or null. */
export function metreLabel(read){
 if(!read)return null;if(read.custom)return 'Custom';
 const s=subdivision(read.subdivision);return metre(read.metre).label.split(' ')[0]+(s.id==='none'?'':' '+s.label);
}
/** Felt-pulse hint for compound metres at a constant tempo, e.g. 6/8 at 120 -> "♩. = 80". */
export function feltPulse(metreId,map){
 const m=METRES.find(x=>x.id===metreId);
 if(!m?.felt||!isConstantMap(map))return '';
 const [bn,bd]=map.points[0].bpm.split('/').map(BigInt),[fn,fd]=m.felt.split('/').map(BigInt);
 const n=bn*fd,d=bd*fn,g=gcd(n,d);return '♩. = '+formatExact((n/g)+'/'+(d/g));
}
