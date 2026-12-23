// Moving notes between clock time and beats, and quantizing them (B.07.5): what a selection allows, and
// why not. The edit commands enforce the same rules; asking first is how a panel or a menu explains them.
// No DOM, no IO, no wording: a caller says each reason in its own words.
const freeze=Object.freeze;

/**
 * Exact beat as a mixed number for reading: 7/2 → "3 + 1/2", -7/2 → "−3 − 1/2",
 * 1/3 → "1/3", 4/1 → "4". Input is a canonical fraction string.
 */
export function mixedBeat(value){
 const m=/^(-?)(\d+)\/(\d+)$/.exec(String(value));
 if(!m)return String(value);
 const neg=m[1]==='-',n=BigInt(m[2]),d=BigInt(m[3]),whole=n/d,rest=n%d,sign=neg?'−':'';
 if(rest===0n)return sign+whole;
 if(whole===0n)return sign+rest+'/'+d;
 return sign+whole+(neg?' − ':' + ')+rest+'/'+d;
}

/**
 * What can be done to the timing of the selected native events.
 * @param {object[]} chosen selected native events (anchored project events)
 * @param {{mapped:boolean,grids:number,snapLevels:number,timeSnap?:boolean,isBound:(e:object)=>boolean}} ctx
 *   mapped: the project has a tempo map; grids, snapLevels, timeSnap: how many grids there are, how many
 *   of their levels snap, and whether time snapping is on; isBound: the event is bound to a pitch identity
 * @returns counts, and for toBeats, toSeconds and quantize either null (it can be done) or the reason it
 *   can't: 'empty', 'no-tempo', 'already', 'bound', 'no-grid', 'mixed', 'snap-off' or 'no-level'.
 * Quantize follows the time snap switch (owner decision, 2026-12-06).
 */
export function timingEdits(chosen,{mapped,grids,snapLevels,timeSnap=true,isBound}){
 const count=chosen.length,inBeats=chosen.filter(e=>e.anchor==='beats'),inSeconds=chosen.filter(e=>e.anchor!=='beats');
 const beats=inBeats.length,seconds=inSeconds.length,mixed=beats>0&&seconds>0;
 const boundBeats=inBeats.filter(isBound).length,boundSeconds=inSeconds.filter(isBound).length;
 return freeze({count,beats,seconds,mixed,boundBeats,boundSeconds,
  toBeats:!count?'empty':!mapped?'no-tempo':!seconds?'already':boundSeconds?'bound':null,
  toSeconds:!count?'empty':!beats?'already':boundBeats?'bound':null,
  quantize:!count?'empty':!grids?'no-grid':mixed?'mixed':!timeSnap?'snap-off':!snapLevels?'no-level':null});
}
