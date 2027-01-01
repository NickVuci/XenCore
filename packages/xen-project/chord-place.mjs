// A note of a chord, in whatever octave, as one whole number. Most temperaments have the octave for their period, and it is then
// the note's place in the chain of generators. Where the period is half an octave, as in Pajara, or another equal part, there is
// a chain from each of the parts, and the number is `place*periods + part`: how many generators, and then how many periods.
const mod=(a,n)=>((a%n)+n)%n;
/** The place in the chain, without the part of the octave. */
export const generatorsOf=(note,periods)=>Math.floor(note/periods);
/** One note, `place` generators and `part` periods from the root. */
export const noteAt=(place,part,periods)=>place*periods+mod(part,periods);
/** From note `b` to note `a`, and for the two added up, their sum. */
export const noteLess=(a,b,periods)=>periods===1?a-b:noteAt(generatorsOf(a,periods)-generatorsOf(b,periods),a-b,periods);
export const noteMore=(a,b,periods)=>periods===1?a+b:noteAt(generatorsOf(a,periods)+generatorsOf(b,periods),a+b,periods);
/** An interval whichever way it goes: the one of the two that is not below 0, and of two in one place the smaller. */
export const sizeOf=(note,periods)=>{const back=noteLess(0,note,periods);return note<0?back:back<0?note:Math.min(note,back);};
/** The notes of a chord wherever it is, as `{notes,from}`: from the lowest place, which is 0, and where that one was. */
export function atHome(notes,periods){
 const all=[...new Set(notes)].sort((a,b)=>a-b);if(!all.length)return {notes:all,from:0};
 // With notes in several parts at the lowest place, it is the one that gives the first list.
 const low=generatorsOf(all[0],periods);let best=null;
 for(const from of all){
  if(generatorsOf(from,periods)!==low)break;const own=all.map(n=>noteLess(n,from,periods)).sort((a,b)=>a-b);
  if(!best||(own.map((n,i)=>n-best.notes[i]).find(Boolean)??0)<0)best={notes:own,from};
 }
 return best;
}
