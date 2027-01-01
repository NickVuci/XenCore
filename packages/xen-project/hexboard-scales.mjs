// Finite, generated scales on the HexBoard. As in Temperament Lab, the two musical
// coordinates are periods and generators. Moving a copy of the scale is a separate
// operation on the physical grid. It doesn't change the generator or the tuning.
import {HEX_KEYS,apart,boardOfSteps,chainLayers,stepsOf} from './hexboard-model.mjs';
import {mosSizes} from './tuning-rail-model.mjs';

const freeze=Object.freeze, range=n=>Array.from({length:n},(_,i)=>i);
const gcd=(a,b)=>b?gcd(b,a%b):a;
const sub=([a,b],[c,d])=>[a-c,b-d], add=([a,b],[c,d])=>[a+c,b+d];
const times=(n,[p,g])=>[n*p,n*g], det=([a,b],[c,d])=>a*d-b*c;
const along=(a,b,x,y)=>add(times(x,a),times(y,b));
const fail=message=>{throw RangeError('HexBoard: '+message);};
function integer(n,min,max,name){
 if(!Number.isSafeInteger(n)||n<min||n>max)fail(name+' needs a whole number between '+min+' and '+max+'.');
 return n;
}

// The point in the first period at generator k, including the periods used to bring it there.
function point(period,generator,k){
 const p=-Math.floor((k*generator+1e-7)/period),c=p*period+k*generator;
 return {p,k,c:Math.abs(c)<1e-7?0:c};
}
function byPitch(period,generator,n,first=0){
 return range(n).map(i=>point(period,generator,first+i)).sort((a,b)=>a.c-b.c);
}

const choices=new WeakMap();
/**
 * Scale sizes up to the first pitch collision, their number of step sizes, and the
 * mode of the track's chain. In an equal division use the nearest fifth that runs
 * through all the steps. A tuning with no such construction keeps its own steps.
 */
export function hexScaleOptions(tuning){
 if(choices.has(tuning))return choices.get(tuning);
 const {period,size,chain,even}=tuning;
 if(size<2||!chain&&!even)return null;
 const fifth=1200*Math.log2(3/2)%period;
 const generator=chain?.generator??range(size).filter(i=>gcd(i,size)===1).map(i=>i*period/size)
  .reduce((a,b)=>Math.abs(b-fifth)<Math.abs(a-fifth)?b:a);
 const most=chain?Math.max(size,256):size;
 const {levels,equalDivision}=mosSizes(generator,period,most);
 if(equalDivision&&equalDivision<size)return null;
 const byCount=new Map(levels.map(l=>[l.count,l]));
 const sizes=range((equalDivision??most)-1).map(i=>{
  const n=i+2,l=byCount.get(n);
  if(l)return freeze({n,kinds:2,signature:l.large+'L '+l.small+'s'});
  return freeze(n===equalDivision?{n,kinds:1,signature:'equal'}:{n,kinds:3,signature:'3 step sizes'});
 });
 const first=chain?.first??-Math.floor(size*.4);
 const mode=byPitch(period,generator,size).findIndex(t=>t.k===-first);
 const bases=levels.filter(l=>l.count<=size),whole=1200*Math.log2(9/8);
 const conventional=bases.filter(l=>l.count>=5&&l.count<=12).sort((a,b)=>Math.abs(Math.log(a.L/whole))-Math.abs(Math.log(b.L/whole)));
 const base=(conventional[0]??bases.at(-1))?.count??size;
 const offset=Math.max(0,Math.min(size-base,-1-first));
 const result=freeze({generator,sizes:freeze(sizes),mode,base,offset});
 choices.set(tuning,result);
 return result;
}

function baseSteps(period,generator,n){
 const notes=byPitch(period,generator,n),steps=notes.map(({p,k,c},i)=>{
  const next=notes[i+1]??{p:1,k:0,c:period};
  return {distance:next.c-c,axis:[next.p-p,next.k-k]};
 }).sort((a,b)=>a.distance-b.distance);
 return [steps.at(-1).axis,steps[0].axis];
}

// The axes are the buttons immediately right and up-right. Reflections are named
// for the horizontal and vertical lines on the *displayed* board.
function reflections({deviceRotation=0,flipHorizontal=false,flipVertical=false}){
 return deviceRotation%2?[flipHorizontal,flipVertical]:[flipVertical,flipHorizontal];
}
function transform([a,b],cfg){
 for(let i=0;i<(cfg.rotation??0);i++)[a,b]=[sub(a,b),a];
 const [x,y]=reflections(cfg);
 if(x)[a,b]=[times(-1,a),sub(b,a)];
 if(y)b=sub(a,b);
 return [a,b];
}
/** Mirror a manual displacement along with the keys. Columns run right, rows down-right. */
export function flipHexPlacement({column,row},deviceRotation,axis){
 const [x,y]=reflections({deviceRotation,[axis]:true});
 const dx=(2*column+row)*(x?-1:1),dy=row*(y?-1:1);
 return freeze({column:(dx-dy)/2||0,row:dy||0});
}
function axes(period,generator,cfg){
 const {style,base,ap,ag,bp,bg}=cfg;
 if(style==='period')return [[1,0],[0,1]];
 // The two extra grids of Miracle in hexLayouts, including their period coordinates.
 if(style==='wilson')return [[1,-11],[1,-10]];
 if(style==='compact')return [[1,-12],[0,1]];
 if(style==='manual'){
  for(const value of [ap,ag,bp,bg])integer(value,-1000,1000,'Each axis');
  return [[ap,ag],[bp,bg]];
 }
 const [L,s]=baseSteps(period,generator,base);
 if(style==='bosanquet')return [L,sub(L,s)];
 if(style==='compressed')return [add(L,s),L];
 fail('Choose a layout family.');
}

// For a scale that admits a linear degree order, degree = n * p + h * k.
// Check every degree, including modes rooted partway down the generator chain.
function scaleOrder(notes){
 const n=notes.length,i=notes.findIndex(t=>t.k!==0),{p,k}=notes[i],h=(i-n*p)/k;
 return Number.isInteger(h)&&notes.every((t,d)=>n*t.p+h*t.k===d)?h:null;
}
function wrapping(notes,a,b,period,generator,cfg){
 const n=notes.length,h=scaleOrder(notes);
 // A complete generator window tiles the entire lattice without gaps. Choose
 // the translation that ascends one period in scale order. Invert the two axes
 // to get its physical displacement, then convert up-right to down-right.
 const d=det(a,b),span=h??Math.round(n*generator/period);
 const vector=(copies,step)=>{
  const m=[step-copies*span,copies*n],right=det(m,b)/d,up=det(a,m)/d;
  return {column:right+up,row:-up};
 };
 const length=v=>v.column**2+v.row**2;
 const automatic=[vector(1,1),vector(-1,1)].sort((x,y)=>length(x)-length(y))[0];
 // If the axes have a very large shear, the natural period by itself
 // is a safe fallback. Copying it at the same pitch is already implicit.
 const fits=v=>Math.max(Math.abs(v.column),Math.abs(v.row))<=1000;
 const {column,row}=cfg.periodPlacement??(fits(automatic)?automatic:vector(0,1));
 integer(column,-1000,1000,'Column shift');integer(row,-1000,1000,'Row shift');
 if(!column&&!row)fail('Move copies by at least one column or row.');
 const [dp,dg]=along(a,b,column+row,-row);
 const order=h===null?null:dp+h*dg/n;
 if(!['scale','manual'].includes(cfg.registerAlignment??'scale'))fail('Choose scale order or manual copy shifts.');
 const manual=cfg.registerAlignment==='manual',aligned=!manual&&Number.isInteger(order);
 const step=aligned?order:integer(cfg.copyPeriodStep??1,-8,8,'Pitch shift');
 const issue=manual||aligned?null:h===null?'scale':'placement';
 return freeze({column:column||0,row:row||0,dp,dg,step,aligned,issue});
}

// Solve (p,k) = (p0,k0) + extension*(1,0) + copy*(dp,dg). Only the
// generator window constrains copy. This also handles negative displacements,
// large offsets and an unlimited number of native period extensions.
function claim(p,k,first,n,{dp,dg,step}){
 if(!dg){
  if(k<first||k>=first+n)return null;
  return dp===step?{p,k}:false; // coincident strips giving different pitches
 }
 const width=Math.abs(dg),i=Math.floor((k-first)/width),base=k-i*width;
 if(base>=first+n)return null;
 if(base+width<first+n)return false;
 const copy=dg<0?-i:i;
 return {p:p+copy*(step-dp),k:base};
}

// Keep the original member identities and exact cents wherever possible. A
// different mode, a longer chain, or playing outside the scale can add pitches
// to the board without changing the reference on the piano roll.
function collect(tuning,generator,notes,start,base,positions,outside){
 const {period,chain}=tuning;
 const entries=tuning.cents.map((c,i)=>({c,member:tuning.members[i],k:chain?.places[i],layer:3}));
 const byGenerator=new Map();
 function entry(k){
  if(byGenerator.has(k))return byGenerator.get(k);
  const {c}=point(period,generator,k);
  let item=entries.find(t=>Math.abs(t.c-c)<1e-6);
  if(!item){item={c,member:null,k,layer:3};entries.push(item);}
  item.k??=k;
  byGenerator.set(k,item);
  return item;
 }
 const first=Math.min(...notes.map(t=>t.k));
 const layer=chainLayers(generator,period,first,first+notes.length-1,{start,count:base});
 for(const {k} of notes)entry(k).layer=layer(k);
 // Unwrapped keys can be exact pitch aliases in a closed equal division.
 for(const [index,{k}] of positions){
  if(byGenerator.has(k))continue;
  if(outside)entry(k);
  else{
   const {c}=point(period,generator,k),alias=notes.find(t=>Math.abs(t.c-c)<1e-6);
   if(alias)byGenerator.set(k,entry(alias.k));else positions.delete(index);
  }
 }
 entries.sort((a,b)=>a.c-b.c).forEach((item,i)=>{item.degree=i;});
 const list=key=>freeze(entries.map(t=>t[key])),size=entries.length;
 const boardTuning=freeze({...tuning,size,even:tuning.even&&size===tuning.size,
  cents:list('c'),members:list('member'),layers:list('layer'),
  chain:chain?freeze({...chain,places:list('k'),turns:freeze(entries.map(t=>Math.round((t.k*generator-t.c)/period))),
   first:Math.min(...entries.map(t=>t.k)),last:Math.max(...entries.map(t=>t.k))}):null});
 const target=freeze(notes.map(t=>entry(t.k).degree)),subset=freeze(target.filter(i=>entries[i].layer===0));
 const steps=new Map();
 for(const [index,{p,k}] of positions){
  const {degree,c}=entry(k);
  steps.set(index,degree+size*(p+Math.round((k*generator-c)/period)));
 }
 return {boardTuning,target,subset,steps};
}

/**
 * An explicit layout from a track's hexTuning. 'current' transforms the actual
 * quick layout (including any saved shift). Scale families use target, mode,
 * base and offset on the chain. All indices are zero-based. Disabled buttons
 * never enter keys, pitch lookup or fingerings. Conflicts block export.
 */
export function createHexLayout(tuning,cfg){
 const {root,style,center=65,register=0,periodWrapping=true}=cfg;
 if(!Number.isFinite(root))fail('Choose the pitch of the root.');
 integer(cfg.rotation??0,0,5,'Musical rotation');integer(cfg.deviceRotation??0,0,3,'Board orientation');
 integer(register,-8,8,'Register');
 const anchor=HEX_KEYS.find(k=>k.index===center);
 if(!anchor)fail('Choose a tonic button from 1 to 139, excluding the command buttons.');
 const at=(key,a,b)=>along(a,b,key.right-anchor.right,key.up-anchor.up);
 if(style==='current'){
  const {right,upRight,shift=0,chain}=cfg.current;
  if(![right,upRight,shift].every(Number.isSafeInteger)||!right&&!upRight||
    chain!==undefined&&(!tuning.chain||!Number.isSafeInteger(chain)))fail('Choose a valid starting layout.');
  const [a,b]=transform([[1,0],[0,1]],cfg),step=stepsOf(tuning,{right,upRight,shift,chain});
  const target=freeze(range(tuning.size)),subset=freeze(target.filter(i=>!tuning.layers[i]));
  return boardOfSteps(tuning,root,key=>{
   const [right,up]=at(key,a,b);return step({right,up})+register*tuning.size;
  },{rise:null,center,target,subset,conflicts:freeze([]),wrapping:null});
 }
 const options=hexScaleOptions(tuning);
 if(!options)fail('This tuning has no generator chain. Use its current layout.');
 const {period}=tuning,{generator,sizes}=options,{target:n,mode=0,base,offset=0}=cfg;
 integer(n,2,sizes.at(-1).n,'Target scale');integer(mode,0,n-1,'Target mode');
 integer(base,2,n,'Base subset');integer(offset,0,n-base,'Base subset position');
 if(sizes[base-2].kinds!==2&&(base!==n||['compressed','bosanquet'].includes(style)))fail('Choose a base subset with two step sizes.');
 const first=-byPitch(period,generator,n)[mode].k,notes=byPitch(period,generator,n,first);
 const [a,b]=transform(axes(period,generator,cfg),cfg);
 if(Math.abs(det(a,b))!==1)fail('The two musical axes must have determinant +1 or −1 to reach every note.');
 const wrap=periodWrapping?wrapping(notes,a,b,period,generator,cfg):null,conflicts=[],positions=new Map();
 for(const key of HEX_KEYS){
  const [p,k]=at(key,a,b),pos=wrap?claim(p,k,first,n,wrap):{p,k};
  if(pos===false)conflicts.push(key.index);
  if(pos)positions.set(key.index,{p:pos.p+register,k:pos.k});
 }
 const {boardTuning,target,subset,steps}=collect(tuning,generator,notes,first+offset,base,positions,!wrap&&cfg.outside);
 return boardOfSteps(boardTuning,root,key=>steps.get(key.index),{rise:null,center,target,subset,wrapping:wrap,conflicts:freeze(conflicts)});
}

function fitAtCenters(tuning,cfg,pitches,centers){
 const {root,register:initialRegister=0}=cfg,{period}=tuning;
 const weights=new Map();
 for(const pitch of pitches)weights.set(pitch,(weights.get(pitch)??0)+1);
 const middle=pitches.length?pitches.reduce((a,b)=>a+b)/pitches.length:root;
 const registers=range(17).map(i=>i-8).sort((a,b)=>
  Math.abs(root+period*a-middle)-Math.abs(root+period*b-middle)||
  Math.abs(a-initialRegister)-Math.abs(b-initialRegister));
 let best={center:centers[0].index,register:initialRegister,covered:0},found=false;
 for(const {index:center} of centers)for(const register of registers){
  const board=createHexLayout(tuning,{...cfg,center,register});
  if(!board.keys.length)continue;
  let covered=0;
  for(const [pitch,count] of weights)if(board.find(pitch))covered+=count;
  if(!found||covered>best.covered){best={center,register,covered};found=true;}
  if(covered===pitches.length)return best;
 }
 return best;
}

function fitAnchor(center){
 const anchor=HEX_KEYS.find(key=>key.index===center);
 if(!anchor)fail('Choose a tonic button from 1 to 139, excluding the command buttons.');
 return anchor;
}

/** Fit the register without moving the tonic button. */
export function fitHexRegister(tuning,cfg,pitches){
 return fitAtCenters(tuning,cfg,pitches,[fitAnchor(cfg.center??65)]).register;
}

/** Fit the tonic button and register without changing the tuning or axes.
 * Keep the current button if it covers as much music as any other. */
export function fitHexLayout(tuning,cfg,pitches){
 const anchor=fitAnchor(cfg.center??65);
 if(!pitches.length)return {center:anchor.index,register:cfg.register??0,covered:0};
 const centers=[...HEX_KEYS].sort((a,b)=>apart(a,anchor)-apart(b,anchor));
 return fitAtCenters(tuning,cfg,pitches,centers);
}

/** The finite tuning and signed pitch indices for a HexBoard v2 tuning bundle.
 * Only the target and pitches actually assigned to keys need space on the device. */
export function hexBoardMap(board){
 if(board.conflicts.length)fail('Resolve overlapping keys before exporting.');
 if(!board.keys.length)fail('No keys are in playing range.');
 const {tuning,target,subset}=board;
 const degrees=[...new Set([...target,...board.keys.map(k=>k.degree)])].sort((a,b)=>a-b);
 // A Scala table starts just above unison and ends with the actual tuning period.
 const classes=degrees.map(i=>tuning.cents[i]);
 if(classes[0]!==0)classes.unshift(0);
 const cents=[...classes.slice(1),tuning.period].map(Math.fround),size=cents.length;
 if(size>1024||cents.some((v,i)=>!Number.isFinite(v)||v<=(cents[i-1]??0)))fail('The pitches do not fit a HexBoard cents table.');
 const id=degree=>classes.indexOf(tuning.cents[degree]);
 const steps=Array(140).fill(null);
 for(const key of board.keys){
  const index=key.periodIndex*size+id(key.degree);
  if(Math.abs(index)>32767)fail('The pitch index is too large. Reduce the register or axes.');
  steps[key.index]=index;
 }
 return freeze({cents:freeze(cents),steps:freeze(steps),target:freeze(target.map(id)),base:freeze(subset.map(id))});
}
