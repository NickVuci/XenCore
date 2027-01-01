// A catalogue of the chords of a temperament, for the tuning at hand: what each one is, how they are sorted, where in the scale
// one fits, and which chords some notes belong to. Miracle has Nick's own catalogue, and the chords of the others are searched from
// their mappings (chord-search.mjs). A note is a place in the chain of generators, counted from the root of the tuning, and where the
// period is part of an octave, also which part (chord-place.mjs). How a chord looks and sounds is an app's.
//
// The sorting is that of Nick's Miracle chord catalog: a chord is filed under the simplest interval in it, then under its core,
// which is that interval and one more note.
import * as m from '../xen-math/index.mjs';
import {centsOf,describeTuning,namedScale,TEMPERAMENT_PRESETS} from './tuning-rail-model.mjs';
import {SECOR,hexTuning} from './hexboard-model.mjs';
import {temperamentMapping} from './temperament-key.mjs';
import {atHome,noteAt,noteLess,noteMore,sizeOf} from './chord-place.mjs';
import {searchChords} from './chord-search.mjs';
import {findTemperament,scaleCounts,temperamentTunings,tuningErrors} from './temperament-model.mjs';
import {MIRACLE_CHORDS,MIRACLE_KINDS,MIRACLE_COMMAS} from './miracle-chords.mjs';
const freeze=Object.freeze;

// ---- Miracle ---------------------------------------------------------------
// From simple to complex, by odd limit. One secor is both 16/15 and 15/14.
const INTERVALS=freeze(['3/2','5/4','6/5','7/4','7/6','7/5','9/8','9/5','9/7','11/8','11/6','11/10','11/7','11/9','15/8','15/11']);
const mapping=m.catalogMapping('miracle11'),basis=m.createPrimeBasis([2n,3n,5n,7n,11n]);
/** How many secors a ratio is along the chain. */
const secors=ratio=>Number(m.mapMonzo(mapping,m.toMonzoInBasis(m.parseFraction(ratio),basis))[1]);
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;},lcm=(a,b)=>a*b/gcd(a,b),odd=n=>{while(n%2===0)n/=2;return n;};
const reduced=(n,d)=>{const g=gcd(n,d);return n/g+'/'+d/g;};
let miracle=null;
function readMiracle(){
 if(miracle)return miracle;
 const intervals=freeze(INTERVALS.map((ratio,index)=>{const n=secors(ratio),prime=Math.max(...ratio.split('/').map(x=>[11,7,5,3].find(p=>Number(x)%p===0)??1));return freeze({index,ratio,also:ratio==='15/8'?'15/14':null,steps:Math.abs(n),place:n,prime});}));
 const rank=new Map(intervals.map(i=>[i.steps,i.index])),byId=new Map();
 const chords=MIRACLE_CHORDS.trim().split('\n').map((line,index)=>{
  const [name,kind,core,commas='',title='',from='']=line.split('|'),parts=name.split(':'),first=Number(parts[0]);
  const ratios=parts.map(p=>p.includes('/')?p:reduced(Number(p),first)),raw=ratios.map(secors),low=Math.min(...raw),powers=raw.map(x=>x-low),places=[...powers].sort((a,b)=>a-b);
  const has=Array(intervals.length).fill(0);for(let i=0;i<places.length;i++)for(let j=0;j<i;j++)has[rank.get(places[i]-places[j])]++;
  const middle=[...core].map(i=>places[Number(i)]);
  const chord=freeze({id:places.join('-'),index,name,ratios:freeze(ratios),powers:freeze(powers),size:places.length,periods:1,span:places.at(-1),kind:MIRACLE_KINDS[parseInt(kind,16)],
   commas:freeze([...commas].map(i=>MIRACLE_COMMAS[Number(i)])),just:!commas,limit:has[14]||has[15]?15:11,has:freeze(has),
   family:intervals[has.findIndex(Boolean)].ratio,core:middle.map(x=>x-middle[0]).join('-'),inCore:freeze(powers.map(p=>middle.includes(p))),mirror:places.map(p=>places.at(-1)-p).reverse().join('-'),
   title:title||null,titleFrom:from===''?null:ratios[powers.indexOf(Number(from))]});
  byId.set(chord.id,chord);return chord;
 });
 miracle=freeze({id:'miracle',name:'Miracle',periods:1,kinds:MIRACLE_KINDS,sizes:freeze([10,11,21,31]),intervals,chords:freeze(chords),byId});return miracle;
}
/** The odd numbers of a just chord as harmonics, and as subharmonics, from low to high: `{over,under}`. Null for others. */
export function chordHarmonics(chord){
 if(!chord.just)return null;
 // Harmonics 7:14:15 and their mirror are one chord in Miracle. It is written as the first, and is counted among the utonal.
 const down=chord.ratios.map(r=>Number(r.split('/')[1])).reduce(lcm),whole=chord.ratios.map(r=>{const [n,d]=r.split('/').map(Number);return n*down/d;}),odds=whole.map(odd),g=odds.reduce(gcd),over=odds.map(n=>n/g).sort((a,b)=>a-b),top=over.reduce(lcm);
 return freeze({over:freeze(over),under:freeze(over.map(n=>top/n).sort((a,b)=>a-b))});
}

// ---- For a tuning ------------------------------------------------------------
const catalogues=new WeakMap(),searched=new Map(),FAR=50;   // cents
/** The chords of a temperament, from the catalogue or of one's own, or null when it has none. */
function readTemperament(key){
 if(!searched.has(key)){
  const t=findTemperament(key),found=t?searchChords(temperamentMapping(key)):null;
  searched.set(key,found?.chords.length?freeze({id:key,name:t.name,periods:t.periods,sizes:scaleCounts(key,temperamentTunings(key)[0]),...found}):null);
 }
 return searched.get(key);
}
const scaleName=(book,count)=>(book.id==='miracle'?namedScale(TEMPERAMENT_PRESETS.find(p=>p.id==='miracle'),count)?.name:null)??book.name+'['+count*book.periods+']';
function catalogueOf(places,book=readMiracle()){
 const {id,name,periods,intervals,kinds,sizes,chords,byId}=book,all=[...places.values()],size=all.length;
 return freeze({id,name,periods,scale:scaleName(book,size),size,first:Math.min(...all),last:Math.max(...all),intervals,kinds,sizes,chords,byId,places});
}
/**
 * The catalogue for a tuning, or null when there is none for it: `{id,name,periods,scale,size,first,last,intervals,kinds,chords,places}`.
 * `periods` is how many make the octave. `first` and `last` are the ends of the tuning's chain, `size` is how long it is, `scale` is the name of a scale with as many notes, and `places` has the
 * place in the chain of each of the tuning's members, by its name. The chords are all there are, also those that don't fit.
 * With a `scale` that is a chain of secors in an equal division, as `hexTuning` finds it, the catalogue is that scale's.
 */
export function chordCatalogue(ref,scale=null){
 const tuning=scale?hexTuning(ref,scale):null;
 if(tuning?.chain?.within){if(!catalogues.has(tuning))catalogues.set(tuning,catalogueOf(new Map(tuning.members.map((id,i)=>[id,tuning.chain.places[i]]))));return catalogues.get(tuning);}
 const info=describeTuning(ref);if(info?.family!=='temperament'||!info.generator||!ref.period)return null;
 if(catalogues.has(ref))return catalogues.get(ref);
 // Notes that sound alike, such as Blackjack's in 10-EDO, are no longer the chord's.
 if(m.chainConstruction(ref.source.tuning)?.aliases)return null;
 const placesOf=()=>new Map(ref.members.map(x=>[x.id,Number(x.id.replace(/^g-(neg-)?/,''))*(x.id.startsWith('g-neg-')?-1:1)]));
 if(info.mappingKey){
  // With a generator from somewhere else, the mapping's intervals are not what they are called.
  if(tuningErrors(info.mappingKey,{period:info.period,generator:info.generator}).some(e=>Math.abs(e.cents)>FAR)){catalogues.set(ref,null);return null;}
  const book=info.mappingKey.startsWith('miracle')?readMiracle():readTemperament(info.mappingKey),made=book?catalogueOf(placesOf(),book):null;catalogues.set(ref,made);return made;
 }
 const cents=centsOf(m.parseExactInterval(info.generator)),result=Math.abs(centsOf(ref.period)-1200)<1e-6&&cents>=SECOR[0]-1e-6&&cents<=SECOR[1]+1e-6?catalogueOf(placesOf()):null;
 catalogues.set(ref,result);return result;
}
/**
 * The notes of a tuning over one octave from its root, by step, for a catalogue of it: `{notes,cents}`. `tuning` is what `hexTuning`
 * makes of it. Where the period is the octave they are its steps, and otherwise its steps once for each period. A step that
 * isn't in the chain, as a board can have, is null.
 */
export function octaveNotes({periods},{chain,cents,period}){
 const notes=[],all=[];for(let part=0;part<periods;part++)chain.places.forEach((place,i)=>{notes.push(Number.isInteger(place)?noteAt(place,periods===1?0:part-chain.turns[i],periods):null);all.push(part*period+cents[i]);});
 return freeze({notes:freeze(notes),cents:freeze(all)});
}
/** Where a chord fits: the notes its root can be, from low to high along the chain. */
export function chordRoots({first,last,periods=1},chord){
 const count=last-first+1-chord.span,out=[];for(let i=0;i<count;i++)for(let part=0;part<periods;part++)out.push(noteMore(chord.powers[0],noteAt(first+i,part,periods),periods));return freeze(out.sort((a,b)=>a-b));
}
/** The places of a chord's notes over a root, in the order of its name. */
export const chordPlaces=(chord,root)=>freeze(chord.powers.map(p=>noteMore(noteLess(p,chord.powers[0],chord.periods),root,chord.periods)));
/** The chord that these places are, as `{chord,root}`, or null. A place counts once, in whatever octaves it is. */
export function chordAt({byId,periods=1},places){
 const {notes,from}=atHome(places,periods),chord=byId.get(notes.join('-'));return chord?freeze({chord,root:noteMore(from,chord.powers[0],periods)}):null;
}
/** The chords that have all of these places and fit in the scale, as `{chord,roots}`, in the order of the catalogue. */
export function chordsWith(catalogue,places){
 const list=[...new Set(places)],out=[];if(!list.length)return freeze(out);
 for(const chord of catalogue.chords){
  if(chord.size<list.length)continue;
  const roots=chordRoots(catalogue,chord).filter(root=>{const own=chordPlaces(chord,root);return list.every(p=>own.includes(p));});if(roots.length)out.push(freeze({chord,roots:freeze(roots)}));
 }
 return freeze(out);
}
/** The simplest ratio of the catalogue that a place is over the root, or null: 6 is 3/2 in Miracle, and 4 is none of them. */
export function placeRatio({intervals,periods=1},place){
 if(!place)return '1/1';const found=intervals.find(i=>i.steps===sizeOf(place,periods));if(!found)return null;
 const [n,d]=found.ratio.split('/').map(Number);if(found.place===place)return found.ratio;
 return 2*d>n?reduced(2*d,n):reduced(d,n);
}
const orders={
 interval:({byId,chords})=>{const at=new Map();for(const c of chords)if(!at.has(c.core))at.set(c.core,at.size);return {key:c=>c.core,at:k=>at.get(k),tell:k=>({core:byId.get(k),family:byId.get(k).family})};},
 kind:({kinds})=>({key:c=>c.kind,at:k=>kinds.indexOf(k),tell:k=>({kind:k})}),
 notes:()=>({key:c=>c.size,at:k=>k,tell:k=>({size:k})}),
 // The first of its scales that has the chord, or for a longer one as many notes as it needs.
 scale:book=>({key:c=>book.sizes.find(n=>c.span<n)??c.span+1,at:k=>k,tell:k=>({count:k,scale:scaleName(book,k)})})
};
/**
 * Chords of a catalogue in groups, by 'interval', 'kind', 'notes' or 'scale'. Each is `{id,chords}` with what its chords
 * share: `core` and `family`, `kind`, `size`, or the `scale` that is the first to have them. The groups by interval are in the
 * order of their families.
 */
export function groupChords(catalogue,chords,by='interval'){
 if(!Object.hasOwn(orders,by))throw RangeError('Chords: unknown order '+by+'.');
 const {key,at,tell}=orders[by](catalogue),groups=new Map();for(const c of chords){const k=key(c);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c);}
 return freeze([...groups].sort((a,b)=>at(a[0])-at(b[0])).map(([k,list])=>freeze({id:String(k),...tell(k),chords:freeze(list)})));
}
