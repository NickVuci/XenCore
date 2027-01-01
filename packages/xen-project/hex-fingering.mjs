// Which key of a HexBoard to use for each note of a piece, when several play the same pitch. Each voice is a line of its own,
// that goes on to a key close by, and straight ahead when it can: along a row. The lower voices are for the left hand and the
// upper ones for the right. What one hand holds at a time stays within its reach, and the hands don't cross without need.
//
// A pitch has one key in a voice for the whole piece, so that a tune is learned once and repeated notes stay put. In another
// voice it can have another.
import {HEX_KEYS,apart,bestHexShift,createHexBoard} from './hexboard-model.mjs';
const freeze=Object.freeze,HOME=HEX_KEYS.find(k=>!k.right&&!k.up),KEYS=new Map(HEX_KEYS.map(k=>[k.index,k]));

// What it costs, in keys. A line costs the way from key to key, and BEND where it turns. NEXT is for the way from a note to the
// next but one, so that a few notes lie under one position of the hand. A chord also costs REACH for each key that its farthest
// notes are apart. For two voices at a time it is HAND for each key between them in one hand, and STRETCH for each one more than
// SPAN. In two hands it is CROSS for each key that the left one is too far right, and hardly anything for being far apart.
// SHARED is for a pitch that two voices have on different keys.
const BEND=1.5,NEXT=.5,REACH=2,HAND=.4,STRETCH=1.5,SPAN=6,CROSS=.3,FAR=.03,SHARED=1;
// How many ways through the piece are kept at a time, how many of them are improved in the end, and how often.
const BEAM=64,POLISHED=4,PASSES=8;
// Notes are together when they begin this close, in seconds. A note overlaps the next when it goes on for longer than a little.
const SAME=.001,LEGATO=.15,held=(a,b)=>a.start+a.duration-b.start>Math.max(.03,LEGATO*Math.min(a.duration,b.duration));
/** How far to the right a key is for the player, with the board turned by some quarters to the right. */
const across=[k=>k.x,k=>k.y,k=>-k.x,k=>-k.y];

const turn=(a,b,c)=>(b.right-a.right)*(c.up-a.up)-(b.up-a.up)*(c.right-a.right);

/** Moments of a sorted list of notes: those that begin together. */
function moments(list){
 const out=[];for(const n of list){const last=out.at(-1);if(last&&n.start-last[0].start<=SAME)last.push(n);else out.push([n]);}return out;
}
/**
 * The lines in one voice. As a rule that is the voice itself, with its chords. When it has several lines that go on at
 * different times, each note belongs to the free line that was nearest to it.
 */
function linesOf(list){
 let overlaps=0;list.forEach((b,i)=>{for(let j=i-1;j>=0&&j>i-12;j--)if(b.start-list[j].start>.03&&held(list[j],b)){overlaps++;break;}});
 if(overlaps<list.length/5)return [list];
 const lines=[];
 for(const together of moments(list)){
  const taken=new Set();
  for(const n of together){
   let line=null;for(const l of lines){const last=l.at(-1);if(!taken.has(l)&&!held(last,n)&&(!line||Math.abs(last.pitch-n.pitch)<Math.abs(line.at(-1).pitch-n.pitch)))line=l;}
   if(!line)lines.push(line=[]);line.push(n);taken.add(line);
  }
 }
 return lines;
}

/**
 * Keys for the notes of a piece. `notes` are `{start,duration,pitch,voice}` in any order, where `voice` is anything that tells
 * them apart, such as a track, and may be left out like `duration`. `quarters` is how far the board is turned to the right.
 *
 * Returns `{keys,voices,effort}`. `voices` has a map for each voice, from the `step` of a board's note to the number of a key, and
 * `keys` is one such map for all of them, with the key that most notes use. A pitch without a key is in neither. `effort` is what it costs, to compare boards for the same
 * piece.
 */
export function hexFingering(notes,board,{quarters=0}={}){
 const list=[];
 for(const {start,duration=0,pitch,voice=null} of notes){const note=board.find(pitch);if(note)list.push({start,duration,pitch:note.pitch,step:note.step,keys:note.keys,voice});}
 // In any order they come out the same: voices are told apart by how high they are and when they begin.
 list.sort((a,b)=>a.start-b.start||a.step-b.step||a.duration-b.duration);
 const own=new Map();for(const n of list){if(!own.has(n.voice))own.set(n.voice,[]);own.get(n.voice).push(n);}
 const lines=[...own.values()].flatMap(linesOf).map(l=>({notes:l,height:l.reduce((sum,n)=>sum+n.pitch,0)/l.length})).sort((a,b)=>a.height-b.height);
 lines.forEach((l,i)=>{l.order=i;l.right=i>=Math.floor(lines.length/2);for(const n of l.notes)n.line=l;});

 // A slot is a pitch in a voice, which gets one key.
 const slots=[],find=new Map();
 for(const n of [...list].sort((a,b)=>a.start-b.start||a.line.order-b.line.order||a.step-b.step)){
  if(!find.has(n.voice))find.set(n.voice,new Map());const mine=find.get(n.voice);
  if(!mine.has(n.step)){const s={id:slots.length,step:n.step,voice:n.voice,options:n.keys.map(i=>KEYS.get(i)),uses:0,parts:[]};slots.push(s);mine.set(n.step,s);}
  n.slot=mine.get(n.step);n.slot.uses++;
 }

 // Everything that costs something is about a slot alone, two of them, three, or all notes of a chord. What happens again costs
 // again, but is worked out once: a table has the cost for each choice of keys.
 const alone=slots.map(s=>Float64Array.from(s.options,k=>apart(HOME,k)*1e-3)),two=new Map(),three=new Map(),chords=new Map(),count=slots.length;
 const pair=(a,b,kind,times=1)=>{if(a===b)return;if(a.id>b.id)[a,b]=[b,a];const id=a.id*count+b.id;if(!two.has(id))two.set(id,{a,b,way:0,hand:0,hands:0,crossed:0,shared:0});two.get(id)[kind]+=times;};
 // A line that goes back to the note it came from has not turned.
 const bend=(a,b,c)=>{if(a===b||b===c||a===c)return;const id=(a.id*count+b.id)*count+c.id;if(!three.has(id))three.set(id,{all:[a,b,c],times:0});three.get(id).times++;};
 for(const l of lines){
  let before=null,earlier=null,line=[];
  for(const together of moments(l.notes)){
   const now=[...new Set([...together].sort((a,b)=>a.step-b.step).map(n=>n.slot))];
   if(before)pair(before,now[0],'way');
   if(earlier)pair(earlier,now[0],'way',NEXT);
   if(now.length>1){
    line=[];now.forEach((s,i)=>{if(i)pair(now[i-1],s,'way');if(i>1)bend(now[i-2],now[i-1],s);});
    if(now.length===2)pair(...now,'way',REACH);else{const id=now.map(s=>s.id).sort((a,b)=>a-b).join();if(!chords.has(id))chords.set(id,{all:now,times:0});chords.get(id).times++;}
   }else{if(line.length===2)bend(...line,now[0]);if(line.at(-1)!==now[0])line=[...line,now[0]].slice(-2);}
   if(before!==now[0]){earlier=before;before=now[0];}
  }
 }
 const x=across[((quarters%4)+4)%4],sounding=[];
 for(const together of moments([...list].sort((a,b)=>a.start-b.start))){
  for(let i=sounding.length;i--;)if(!(sounding[i].start+sounding[i].duration>together[0].start+.02))sounding.splice(i,1);
  for(const a of together){
   for(const b of sounding){
    if(a.line===b.line||a.slot===b.slot)continue;const [low,high]=a.line.order<b.line.order?[a.slot,b.slot]:[b.slot,a.slot];
    if(a.line.right===b.line.right)pair(low,high,'hand');else pair(low,high,low.id<high.id?'hands':'crossed');
   }
   sounding.push(a);
  }
 }
 const same=new Map();
 for(const s of slots){for(const o of same.get(s.step)??[])pair(o,s,'shared');same.set(s.step,[...same.get(s.step)??[],s]);}

 // The tables, and for each slot those that it is in: `mine` is the way in a table from one of its keys to the next, and the
 // others say the same of the other slots.
 const beside=slots.map(()=>[]),turns=slots.map(()=>[]),within=slots.map(()=>[]);
 for(const {a,b,way,hand,hands,crossed,shared} of two.values()){
  const wide=b.options.length,cost=new Float64Array(a.options.length*wide);
  a.options.forEach((k,i)=>b.options.forEach((o,j)=>{
   const far=apart(k,o);cost[i*wide+j]=way*far+hand*(HAND*far+STRETCH*Math.max(0,far-SPAN))+(hands+crossed)*FAR*far+CROSS*(hands*Math.max(0,x(k)-x(o)+1)+crossed*Math.max(0,x(o)-x(k)+1))+(k===o?0:shared*SHARED);
  }));
  const line=way>0;beside[a.id].push({other:b.id,cost,mine:wide,its:1,line});beside[b.id].push({other:a.id,cost,mine:1,its:wide,line});
 }
 for(const {all,times} of three.values()){
  const [a,b,c]=all,sizes=[b.options.length*c.options.length,c.options.length,1],cost=new Float64Array(a.options.length*sizes[0]);let n=0;
  for(const i of a.options)for(const j of b.options)for(const k of c.options)cost[n++]=turn(i,j,k)?times*BEND:0;
  const ids=all.map(s=>s.id);ids.forEach((id,i)=>turns[id].push({cost,mine:sizes[i],one:ids[(i+1)%3],ones:sizes[(i+1)%3],two:ids[(i+2)%3],twos:sizes[(i+2)%3]}));
 }
 for(const {all,times} of chords.values())for(const s of all)within[s.id].push({others:all.filter(o=>o!==s),times});
 /** What each key of a slot costs, given the keys that the others have in `at`. Those with -1 have none yet. */
 function costs(s,at,without=-1){
  const out=Float64Array.from(alone[s.id]),n=out.length;
  for(const {other,cost,mine,its} of beside[s.id]){const o=at[other];if(o>=0&&other!==without)for(let i=0,p=o*its;i<n;i++,p+=mine)out[i]+=cost[p];}
  for(const {cost,mine,one,ones,two,twos} of turns[s.id])if(at[one]>=0&&at[two]>=0&&one!==without&&two!==without)for(let i=0,p=at[one]*ones+at[two]*twos;i<n;i++,p+=mine)out[i]+=cost[p];
  for(const {others,times} of within[s.id]){
   const there=[];let reach=0;for(const o of others)if(at[o.id]>=0&&o.id!==without){const k=o.options[at[o.id]];for(const h of there)reach=Math.max(reach,apart(h,k));there.push(k);}
   for(let i=0;i<n;i++){let all=reach;for(const h of there)all=Math.max(all,apart(h,s.options[i]));out[i]+=times*REACH*(all-reach);}
  }
  return out;
 }

 // Go through the piece with many ways at a time, and keep the best of them at each new note.
 let ways=[{at:new Int16Array(count).fill(-1),sum:0}];
 for(const s of slots){
  const next=[];for(const way of ways)costs(s,way.at).forEach((cost,i)=>next.push({way,i,sum:way.sum+cost}));
  ways=next.sort((a,b)=>a.sum-b.sum).slice(0,BEAM).map(({way,i,sum})=>{const at=way.at.slice();at[s.id]=i;return {at,sum};});
 }
 const total=at=>{const begun=new Int16Array(count).fill(-1);let sum=0;for(const s of slots){sum+=costs(s,begun)[at[s.id]];begun[s.id]=at[s.id];}return sum;};
 // Then move single notes, and two that follow each other, while that makes it easier.
 let best=null;
 for(const {at} of ways.slice(0,POLISHED)){
  for(let pass=0,moved=true;moved&&pass<PASSES;pass++){
   moved=false;
   for(const s of slots){
    if(s.options.length<2)continue;
    const own=costs(s,at);let pick=at[s.id];own.forEach((c,i)=>{if(c<own[pick]-1e-9)pick=i;});if(pick!==at[s.id]){at[s.id]=pick;moved=true;}
    for(const {other,cost,mine,its,line} of beside[s.id]){
     const o=slots[other];if(!line||other<s.id||o.options.length<2)continue;
     // The best key for the other with each key of this one. Turns that both are in are weighed in full.
     const was=at[s.id],then=at[other],mineOnly=costs(s,at,other),both=turns[s.id].filter(t=>t.one===other||t.two===other);let least=Infinity,choice=[was,then];
     const itsOnly=costs(o,at,s.id),shared=within[s.id].filter(w=>w.others.includes(o));
     const price=(i,j)=>{
      let sum=mineOnly[i]+itsOnly[j]+cost[i*mine+j*its];
      for(const t of both){const third=t.one===other?at[t.two]:at[t.one];sum+=t.cost[i*t.mine+j*(t.one===other?t.ones:t.twos)+third*(t.one===other?t.twos:t.ones)];}
      for(const {others,times} of shared){
       const rest=others.filter(z=>z!==o).map(z=>z.options[at[z.id]]),a=s.options[i],b=o.options[j],span=(...keys)=>Math.max(0,...keys.flatMap((k,n)=>keys.slice(0,n).map(h=>apart(h,k))));
       sum+=times*REACH*(span(...rest,a,b)-span(...rest,a)-span(...rest,b)+span(...rest));
      }
      return sum;
     };
     const now=price(was,then);for(let i=0;i<s.options.length;i++)for(let j=0;j<o.options.length;j++){const sum=price(i,j);if(sum<least-1e-9){least=sum;choice=[i,j];}}
     if(least<now-1e-9){[at[s.id],at[other]]=choice;moved=true;}
    }
   }
  }
  const sum=total(at);if(!best||sum<best.sum-1e-9)best={at,sum};
 }
 const voices=new Map([...find].map(([voice,mine])=>[voice,new Map([...mine].map(([step,s])=>[step,s.options[best.at[s.id]].index]))])),keys=new Map();
 for(const [step,all] of same){const uses=new Map();for(const s of all){const k=voices.get(s.voice).get(step);uses.set(k,(uses.get(k)??0)+s.uses);}keys.set(step,[...uses].reduce((a,b)=>b[1]>a[1]?b:a)[0]);}
 return freeze({keys,voices,effort:best?.sum??0});
}

const OCTAVES=[0,-1,1,-2,2];
/**
 * Where a board begins, as the `shift` of createHexBoard, so that a piece is easiest to play. It is `bestHexShift` or some
 * periods from there, where every key has the same step as before, only higher or lower. Another period is for a piece that has
 * as many of its notes there, and is easier by a tenth or more. It never leaves more keys without a pitch that can sound.
 */
export function easiestHexShift(tuning,layout,notes,{quarters=0}={}){
 const near=bestHexShift(tuning,layout,notes.map(n=>n.pitch)),keys=createHexBoard(tuning,{...layout,shift:near}).keys.length;let best=null;
 for(const by of OCTAVES){
  const shift=near+by*tuning.size,board=createHexBoard(tuning,{...layout,shift}),there=notes.filter(n=>board.find(n.pitch)).length;if(!there||best&&(there<best.there||there===best.there&&board.keys.length<keys))continue;
  const {effort}=hexFingering(notes,board,{quarters});if(!best||there>best.there||effort<best.effort*(best.by?1:.9))best={by,shift,there,effort};
 }
 return best?.shift??near;
}
