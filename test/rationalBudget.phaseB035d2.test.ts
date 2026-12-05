import {describe,it,expect} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const)describe('B.03.5d.2 rational document budget '+label,()=>{
 it('rejects intermediate product growth before allocation and restores ordinary exact arithmetic',()=>{
  const big=m.BigRational.from(1n<<10000n,1n);
  expect(()=>m.withRationalDocumentBudget(()=>big.mul(big))).toThrow(/intermediate size/);
  expect(big.mul(big).num).toBe(1n<<20000n);
  expect(()=>m.withRationalDocumentBudget(()=>m.withRationalDocumentBudget(()=>0))).toThrow(/nested/);
  expect(m.withRationalDocumentBudget(()=>m.BigRational.from(2n,3n).add(m.BigRational.from(3n,5n)).toFractionString())).toBe('19/15');
 });
});
