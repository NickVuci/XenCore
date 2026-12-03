// Reusable history for immutable normalized snapshots (including non-musical settings).
// normalize must validate and return an immutable value; equals must be pure.
export function createEditHistory(initial,{normalize=v=>v,equals=Object.is,limit=64,initiallyDirty=false}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>1024)throw new RangeError('Invalid history limit.');
  let current=normalize(initial),baseline=initiallyDirty?null:current, past=[],future=[],version=0,lastAction=null;
  const dirty=()=>baseline===null||!equals(current,baseline);
  const snapshot=()=>({value:current,dirty:dirty(),canUndo:past.length>0,canRedo:future.length>0,version,
    undoLabel:past.at(-1)?.label??null,redoLabel:future.at(-1)?.label??null,lastAction});
  function commit(transform,label='Edit'){
    if(typeof transform!=='function')throw new TypeError('Expected a transaction function.');
    const next=normalize(transform(current));
    if(equals(current,next))return false;
    past.push({value:current,label});
    if(past.length>limit)past.shift();
    current=next;future=[];version++;lastAction=label;return true;
  }
  function undo(){
    if(!past.length)return false;
    const entry=past.pop();future.push({value:current,label:entry.label});
    current=entry.value;version++;lastAction='Undo: '+entry.label;return true;
  }
  function redo(){
    if(!future.length)return false;
    const entry=future.pop();past.push({value:current,label:entry.label});
    current=entry.value;version++;lastAction='Redo: '+entry.label;return true;
  }
  function replace(next,{dirty=false}={}){
    const normalized=normalize(next);
    current=normalized;baseline=dirty?null:current;past=[];future=[];version++;lastAction=null;
  }
  function markExported(){baseline=current;}
  return {snapshot,commit,undo,redo,replace,markExported};
}
