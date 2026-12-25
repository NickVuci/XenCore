// Entering chords: names such as 4:5:6:15/8, what they are in the tuning at hand, and which notes make a chord.
// Pitches are in cents, on the scale of a project's curves. `snap(pitch,min,max)` is a workstation's: the nearest
// guide as `{pitch}`, or null while nothing snaps. The edit itself is the `chord` command of native-canvas-edit.mjs.
import {MIN_PITCH,MAX_PITCH} from './pitch-range.mjs';
const freeze=Object.freeze,SAME=.01;
function fail(message){throw new RangeError('Chord: '+message);}
const same=(a,b)=>Math.abs(a-b)<SAME;

/**
 * The cents of a chord's notes over its first one. Whole numbers are counted from the first, and a ratio from the root:
 * 4:5:6 is 1/1 5/4 3/2, and 4:5:6:15/8 adds 15/8 to it.
 */
export function chordCents(name){
 const parts=typeof name==='string'?name.split(':'):[];
 if(!parts.length||parts.length>32||parts.some(p=>!/^[1-9]\d{0,5}(\/[1-9]\d{0,5})?$/.test(p))||parts[0].includes('/'))fail('expected a name such as 4:5:6 or 4:5:6:15/8.');
 const first=Number(parts[0]);
 return freeze(parts.map(p=>{const [n,d]=p.split('/').map(Number);return 1200*Math.log2(d?n/d:n/first);}));
}
const kind=(id,label,chords)=>freeze({id,label,chords:freeze(chords.map(([name,label])=>freeze({name,label})))});
/** Chords to choose from: `{id,label,chords:[{name,label}]}`. */
export const CHORD_KINDS=freeze([
 kind('triads','Triads',[['4:5:6','Major'],['10:12:15','Minor'],['6:7:9','Subminor'],['14:18:21','Supermajor'],['18:22:27','Neutral'],['5:6:7','Diminished']]),
 kind('sevenths','Sevenths',[['4:5:6:7','Harmonic'],['4:5:6:15/8','Major'],['10:12:15:18','Minor'],['6:7:9:7/4','Subminor'],['5:6:7:9','Half-diminished'],['6:7:7/5:7/4','Subharmonic']]),
 kind('open','Open',[['6:8:9','Suspended 4'],['8:9:12','Suspended 2'],['4:6:9','Fifths'],['9:12:16','Fourths'],['4:6:7','No third'],['6:7:8','Septimal']]),
 kind('bigger','Bigger',[['4:5:6:7:9','Harmonic ninth'],['4:5:6:15/8:9','Major ninth'],['10:12:15:18:9/4','Minor ninth'],['4:5:6:9','Added ninth'],['4:5:6:7:9:11','Harmonic 11th'],['8:9:10:11:12','Cluster']])
]);
/** Intervals over the root to build a chord from, from low to high. */
export const CHORD_INTERVALS=freeze(['9/8','7/6','6/5','11/9','5/4','9/7','4/3','11/8','7/5','3/2','8/5','5/3','7/4','9/5','15/8','2/1']);
const size=ratio=>{const [n,d]=ratio.split('/').map(Number);return 1200*Math.log2(n/d);};

/** The pitch nearest to an interval over a root in the tuning, the interval itself without one, or null out of range. */
function near(root,cents,snap){
 const pitch=root+cents;if(pitch<MIN_PITCH||pitch>MAX_PITCH)return null;if(!cents)return pitch;
 try{return snap?.(pitch,MIN_PITCH,MAX_PITCH)?.pitch??pitch;}catch{return pitch;}
}
/** The pitches of a chord over a root, from low to high, each once. Notes out of range are left out. */
export function chordPitches(root,cents,snap=null){
 const out=[];
 for(const pitch of cents.map(c=>near(root,c,snap)).filter(p=>p!==null).sort((a,b)=>a-b))if(!out.length||!same(out.at(-1),pitch))out.push(pitch);
 return freeze(out);
}
/** The first of `CHORD_KINDS` that these pitches are, in the tuning: `{kind,name,label}` or null. The lowest is the root. */
export function nameChord(pitches,snap=null){
 const sorted=[...pitches].sort((a,b)=>a-b);if(!sorted.length)return null;
 for(const {id,chords} of CHORD_KINDS)for(const {name,label} of chords){
  const p=chordPitches(sorted[0],chordCents(name),snap);
  if(p.length===sorted.length&&p.every((x,i)=>same(x,sorted[i])))return freeze({kind:id,name,label});
 }
 return null;
}
/** Take the note at an interval out of a chord, or put it in. The root stays. Cents over the root, from low to high. */
export function toggleChordNote(root,cents,interval,snap=null){
 const at=near(root,interval,snap),is=c=>{const p=near(root,c,snap);return p!==null&&at!==null&&same(p,at);};
 const rest=cents.filter(c=>!is(c)),out=at===null||rest.length<cents.length?rest:[...rest,interval];
 return freeze([...(out.some(c=>same(c,0))?[]:[0]),...out].sort((a,b)=>a-b));
}
/** `CHORD_INTERVALS` as `{ratio,cents,on}`. Of those that are one note in the tuning, only the nearest to it is on. */
export function chordIntervals(root,cents,snap=null){
 const chord=chordPitches(root,cents,snap),all=CHORD_INTERVALS.map(ratio=>{const c=size(ratio),pitch=near(root,c,snap);return {ratio,cents:c,pitch,off:pitch===null?Infinity:Math.abs(pitch-root-c)};});
 return freeze(all.map((a,i)=>freeze({ratio:a.ratio,cents:a.cents,on:a.pitch!==null&&chord.some(p=>same(p,a.pitch))
  &&!all.some((b,j)=>j!==i&&b.pitch!==null&&same(a.pitch,b.pitch)&&(b.off<a.off-1e-6||Math.abs(b.off-a.off)<=1e-6&&j<i))})));
}
/** The steps of the tuning from a root up to one period, in cents over it. Without a tuning, every 100 cents. */
export function stepsOver(root,period,snap=null){
 if(!(period>0)||!Number.isFinite(period))fail('expected a period in cents.');
 const next=at=>{try{return snap?.(at+SAME,at+SAME,MAX_PITCH)?.pitch??null;}catch{return null;}},out=[0];
 if(next(root)===null){for(let c=100;c<period-.05;c+=100)out.push(c);return freeze(out);}
 for(let at=next(root);at!==null&&at-root<period-.05&&out.length<512;at=next(at))out.push(at-root);
 return freeze(out);
}
/** The notes that start and end with a note, itself too, from low to high. `events` are realized, of one track. */
export function chordOf(events,id){
 const note=events.find(e=>e.id===id);if(!note)return freeze([]);
 return freeze(events.filter(e=>Math.abs(e.start-note.start)<1e-3&&Math.abs(e.duration-note.duration)<1e-3).sort((a,b)=>a.pitchCurve[0].pitch-b.pitchCurve[0].pitch));
}
