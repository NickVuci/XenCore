// Strict, bounded JSON boundary for the approved v5 wire format.
// No live document state is touched. Native event reconstruction belongs to 5d.2.
import {BigRational} from '../xen-math/index.mjs';
export const PERSISTENCE_LIMITS=Object.freeze({bytes:32*1024*1024,depth:64,tokens:2000000,eventIdBytes:1024,rationalBits:4096});
export class PitchPersistenceError extends Error{
 constructor(code,path,message){super(path+': '+message);this.name='PitchPersistenceError';this.code=code;this.path=path;}
}
export function reject(code,path,message){throw new PitchPersistenceError(code,path,message);}
const dangerous=new Set(['__proto__','constructor','prototype']);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function record(o,required,optional,path){
 if(!o||typeof o!=='object'||Array.isArray(o)||![Object.prototype,null].includes(Object.getPrototypeOf(o))||
 required.some(k=>!own(o,k))||Object.keys(o).some(k=>dangerous.has(k)||!required.includes(k)&&!optional.includes(k)))
  reject('FIELDS',path,'unexpected or missing record fields.');
 return o;
}
export function array(a,max,path,min=0){if(!Array.isArray(a)||a.length<min||a.length>max)reject('LIMIT',path,'invalid array or length.');return a;}
export function string(s,max,path){if(typeof s!=='string'||s.length>max||!wellFormed(s))reject('STRING',path,'invalid or oversized string.');return s;}
export function identity(s,path){if(typeof s!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(s))reject('ID',path,'invalid identity.');return s;}
export function number(n,path){if(typeof n!=='number'||!Number.isFinite(n))reject('NUMBER',path,'expected finite binary64 number.');return n===0?0:n;}
export function integer(n,min,max,path){if(!Number.isSafeInteger(n)||n<min||n>max)reject('NUMBER',path,'integer outside bounds.');return n;}
export function bigintString(s,bits,path){
 if(typeof s!=='string'||s.length>Math.ceil(bits*Math.LOG10E*Math.LN2)+2||! /^(?:0|-?[1-9][0-9]*)$/.test(s))reject('INTEGER',path,'invalid canonical integer.');
 const n=BigInt(s);if((n<0n?-n:n).toString(2).length>bits)reject('LIMIT',path,'integer bit limit exceeded.');return n;
}
function wellFormed(s){for(let i=0;i<s.length;i++){const n=s.charCodeAt(i);if(n>=0xd800&&n<=0xdbff){const b=s.charCodeAt(++i);if(!(b>=0xdc00&&b<=0xdfff))return false;}else if(n>=0xdc00&&n<=0xdfff)return false;}return true;}
export function rationalString(s,path){
 if(typeof s!=='string'||s.length>2470||! /^(?:0|-?[1-9][0-9]*)\/[1-9][0-9]*$/.test(s))reject('RATIONAL',path,'invalid canonical rational.');
 const [a,b]=s.split('/'),n=bigintString(a,PERSISTENCE_LIMITS.rationalBits,path),d=bigintString(b,PERSISTENCE_LIMITS.rationalBits,path);
 if(BigRational.from(n,d).toFractionString()!==s)reject('RATIONAL',path,'rational must be reduced.');return s;
}
export function strictParseJSON(input){return parseBoundedJSON(input,PERSISTENCE_LIMITS.bytes,PERSISTENCE_LIMITS.depth,PERSISTENCE_LIMITS.tokens);}
// Recovery wrapper carries two already serialized bounded documents.
export function strictParseRecoveryJSON(input){return parseBoundedJSON(input,4*PERSISTENCE_LIMITS.bytes+8192,8,128);}
function parseBoundedJSON(input,maxBytes,maxDepth,maxTokens){
 let s;
 if(input instanceof Uint8Array){
  if(input.byteLength>maxBytes)reject('LIMIT','$','document byte limit exceeded.');
  if(input[0]===0xef&&input[1]===0xbb&&input[2]===0xbf)reject('UTF8','$','BOM not supported.');
  try{s=new TextDecoder('utf-8',{fatal:true}).decode(input);}catch{reject('UTF8','$','invalid UTF-8.');}
 }else if(typeof input==='string'){
  if(input.length>maxBytes||!wellFormed(input)||new TextEncoder().encode(input).length>maxBytes)reject('LIMIT','$','invalid or oversized document text.');
  s=input;
 }else reject('TYPE','$','expected UTF-8 bytes or text.');
 let i=0,tokens=0;
 const fail=(message)=>reject('JSON','$@'+i,message);
 const ws=()=>{while(i<s.length&&(s[i]===' '||s[i]==='\t'||s[i]==='\r'||s[i]==='\n'))i++;};
 const tick=()=>{if(++tokens>maxTokens)reject('LIMIT','$@'+i,'JSON token limit exceeded.');};
 function quoted(){
  if(s[i++]!=='"')fail('expected string.');
  const start=i-1;while(i<s.length){
   const c=s.charCodeAt(i++);
   if(c===34){let v;try{v=JSON.parse(s.slice(start,i));}catch{fail('invalid string escape.');}
    if(!wellFormed(v))fail('unpaired Unicode surrogate.');return v;}
   if(c<32)fail('unescaped control character.');
   if(c===92){if(i>=s.length)fail('unterminated escape.');i++;}
  }fail('unterminated string.');
 }
 const numeric=/-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
 function parse(depth){
  if(depth>maxDepth)reject('LIMIT','$@'+i,'JSON nesting limit exceeded.');
  ws();tick();const ch=s[i];
  if(ch==='"')return quoted();
  if(ch==='{'){
   i++;ws();const o=Object.create(null),keys=new Set();if(s[i]==='}'){i++;return o;}
   while(true){ws();tick();const k=quoted();if(dangerous.has(k)||keys.has(k))fail('duplicate or prohibited record key.');keys.add(k);
    ws();if(s[i++]!==':')fail('expected colon.');o[k]=parse(depth+1);ws();const sep=s[i++];if(sep==='}')return o;if(sep!==',')fail('expected object separator.');
   }
  }
  if(ch==='['){
   i++;ws();const a=[];if(s[i]===']'){i++;return a;}
   while(true){a.push(parse(depth+1));ws();const sep=s[i++];if(sep===']')return a;if(sep!==',')fail('expected array separator.');}
  }
  for(const [word,v] of [['true',true],['false',false],['null',null]])if(s.startsWith(word,i)){i+=word.length;return v;}
  numeric.lastIndex=i;const match=numeric.exec(s);if(!match)fail('invalid value.');
  const token=match[0];i=numeric.lastIndex;const v=Number(token);
  if(!Number.isFinite(v)||v===0&&/[1-9]/.test(token.split(/[eE]/)[0]))fail('number overflow or underflow.');
  return v===0?0:v;
 }
 const result=parse(0);ws();if(i!==s.length)fail('trailing data.');return result;
}
export function checkedJSON(value){
 const text=JSON.stringify(value);strictParseJSON(text);return text;
}
export function at(path,operation){
 try{return operation();}catch(e){if(e instanceof PitchPersistenceError)throw e;reject('VALIDATION',path,String(e?.message??e).slice(0,512));}
}
