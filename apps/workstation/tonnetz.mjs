// A Tonnetz link carries only numeric chord choices. Build an ordinary XenRoll
// project here so the sender never has to reproduce our project file format.
import {degreePitchIdentity} from '../../packages/xen-math/index.mjs';
import {createPitchContourProject,reconstructPitchContour} from '../../packages/xen-music/index.mjs';
import {getPreset,instantiate} from '../../packages/xen-audio/sound/index.mjs';
import {createPitchDocument} from './pitch-document.mjs';
import {emptySound} from './sound-document.mjs';
import {planMetre} from './rhythm-rail-model.mjs';
import {planRail} from './tuning-rail-model.mjs';

const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const beat=ticks=>ticks%2 ? ticks+'/2' : (ticks/2)+'/1';
export function tonnetzDocument(hash){
 const invalid=()=>{throw RangeError('Invalid Tonnetz progression. Reopen it from the lattice.');};
 if(!hash.startsWith('#tonnetz=')||hash.length>8192)invalid();
 let data;
 try{data=JSON.parse(decodeURIComponent(hash.slice(9)));}catch{invalid();}
 if(!Array.isArray(data)||data.length!==5)invalid();
 const [version,edo,rootHz,bpm,chords]=data;
 if(version!==1||!integer(edo,1,72)||!Number.isFinite(rootHz)||rootHz<60||rootHz>1000||
    !integer(bpm,30,300)||!Array.isArray(chords)||!integer(chords.length,1,128))invalid();
 for(const row of chords){
  if(!Array.isArray(row)||row.length!==5||!row.slice(0,3).every(n=>integer(n,0,edo-1))||
     !integer(row[3],0,2)||!integer(row[4],1,16))invalid();
 }
 const {context}=planRail(null,{rootHz,period:'2/1',tuning:{family:'equal',divisions:edo},scale:null});
 const ref=context.collection.references.find(r=>r.id==='tuning');
 const {rhythm,tempoMap}=planMetre({project:{tempoMap:null},rhythm:null},'4/4','2',String(bpm)).command;
 const instruments={bass:instantiate(getPreset('xs.bass'),{instanceId:'bass'}),
  chords:instantiate(getPreset('xs.triangle'),{instanceId:'chords'})};
 const events=[],chordIds=[],assignments={};
 let cursor=0;
 for(const [index,[root,diagonal,right,bassIndex,length]] of chords.entries()){
  const degrees=[root,root+diagonal,root+right];
  function note(step,part,i){
   const id='tn-'+index+'-'+part+'-'+i;
   const memberId=ref.members[((step%edo)+edo)%edo].id;
   const pitchAnchor=degreePitchIdentity({referenceId:ref.id,memberId,periodIndex:BigInt(Math.floor(step/edo))});
   events.push(reconstructPitchContour({anchor:'beats',id,startBeat:beat(cursor),durationBeats:beat(length),
    amplitude:part==='bass' ? .19 : .092,pitchAnchor,knotIndex:0,displacementCents:0,offsets:[{offsetBeats:'0/1',cents:0}]},context));
   assignments[id]={instrument:part};
   if(part==='chords')chordIds.push(id);
  }
  // Keep the chosen bass in one low octave. Preserve the complete upper chord,
  // including the chosen member, with one voice per distinct lattice pitch.
  note(degrees[bassIndex]%edo-2*edo,'bass',0);
  [...new Set(degrees)].forEach((step,i)=>note(step,'chords',i));
  cursor+=length;
 }
 const defaults={tuning:ref.id,rhythm:'main'};
 return createPitchDocument({project:createPitchContourProject({context,tempoMap,events}),rhythm,
  tracks:[{id:'t1',name:'Bass',instrument:'bass',...defaults},
   {id:'t2',name:'Chords',instrument:'chords',events:chordIds,...defaults}],
  sound:{...emptySound(),instruments,events:assignments}});
}
