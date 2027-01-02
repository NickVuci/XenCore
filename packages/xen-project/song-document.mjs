// The optional `song` section of xen-workstation-project-v1: the title of the project, and the tuning and rhythm that every
// track without its own goes by. Its default instrument is in `sound`, where it has always been.
//
// "song": {"title":"Nocturne","tuning":"tuning","rhythm":"main"}
//
// The ids are referenced loosely, like those of a track: one that no longer exists is ignored, never an error.
// Written only when it holds something. It changes no note by itself.
import {record,reject} from '../xen-music/strict-json.mjs';

export const SONG_LIMITS=Object.freeze({title:120});
const KEYS=['title','tuning','rhythm'],CONTROL=/[\u0000-\u001f]/;   // eslint-disable-line no-control-regex

/** Validate and canonicalise the section. Null when there is nothing to store. */
export function validateSong(raw){
 if(raw===null||raw===undefined)return null;
 record(raw,[],KEYS,'$.song');const song={};
 for(const key of KEYS){
  const value=raw[key];if(!Object.hasOwn(raw,key)||value===null)continue;
  const title=key==='title';
  if(typeof value!=='string'||!value.trim()||value.length>(title?SONG_LIMITS.title:128)||CONTROL.test(value))
   reject(title?'STRING':'ID','$.song.'+key,title?'expected a title of 1–'+SONG_LIMITS.title+' characters.':'invalid id.');
  song[key]=value;
 }
 return Object.keys(song).length?Object.freeze(song):null;
}
/** The section with its `title`, `tuning` or `rhythm` changed. Null or an empty text takes it away. */
export function withSongChange(song,field,value){
 if(!KEYS.includes(field))throw RangeError('Unknown song setting.');
 const text=value===null||value===undefined?'':String(value).trim();
 return validateSong({...song,[field]:text?field==='title'?text.slice(0,SONG_LIMITS.title).trim():text:null});
}
/** The tuning and rhythm a track goes by: its own, else the song's, else null. Those that no longer exist don't count. */
export function trackSettings(doc,track){
 const has={tuning:id=>!!doc.project.context?.collection.references.some(r=>r.id===id),rhythm:id=>!!doc.rhythm?.grids.some(g=>g.id===id)};
 const pick=key=>[track[key],doc.song?.[key]].find(id=>id&&has[key](id))??null;
 return Object.freeze({tuning:pick('tuning'),rhythm:pick('rhythm')});
}
