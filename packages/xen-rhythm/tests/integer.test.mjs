// Number -> BigInt conversion used for exact ordinals and counts.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bigInt} from '../integer.mjs';
import {createReferenceGrid,equalReferenceLevel,referenceGuidesInRange,subtractBeats,addBeats,compareBeats} from '../index.mjs';

test('bigInt converts safe integers exactly and rejects everything else',()=>{
 for(const n of [0,1,14,-50,65536,Number.MAX_SAFE_INTEGER,-Number.MAX_SAFE_INTEGER])assert.equal(bigInt(n),BigInt(String(n)));
 assert.equal(Object.is(Number(bigInt(-0)),0),true);
 for(const bad of [1.5,NaN,Infinity,2**53,'3',3n,null])assert.throws(()=>bigInt(bad),/safe integer/);
});

test('guide enumeration stays exact across many consecutive ordinals',()=>{
 const g=createReferenceGrid({period:4,origin:'-1/3',levels:[equalReferenceLevel(4,14)]});
 const guides=referenceGuidesInRange(g,'-50','800',{maxGuides:4096});
 // Every consecutive pair is exactly one pulse (2/7) apart, and the ends are tight.
 for(let i=1;i<guides.length;i++)assert.equal(subtractBeats(guides[i].beat,guides[i-1].beat),'2/7',String(i));
 assert.ok(compareBeats(guides[0].beat,'-50')>=0&&compareBeats(subtractBeats(guides[0].beat,'2/7'),'-50')<0);
 assert.ok(compareBeats(guides.at(-1).beat,'800')<=0&&compareBeats(addBeats(guides.at(-1).beat,'2/7'),'800')>0);
 assert.equal(guides.length,2975);
});
