import {describe,it,expect} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const)describe('B.03.5d.1 symbolic document budgets '+label,()=>{
 it('charges across calls, preserves local bounds, and restores scope after failure',()=>{
  expect(()=>m.withSymbolicDocumentBudget(()=>{
   m.chargeSymbolicDocumentWork('comparisons',m.SYMBOLIC_DOCUMENT_LIMITS.comparisons);
   m.compareIntervalValues(m.parseIntervalValueKey(''),m.parseIntervalValueKey(''));
  })).toThrow(/document comparisons/);
  expect(m.compareIntervalValues(m.parseIntervalValueKey(''),m.parseIntervalValueKey(''))).toBe(0);
  expect(()=>m.withSymbolicDocumentBudget(()=>m.withSymbolicDocumentBudget(()=>0))).toThrow(/nested/);
  expect(()=>m.withSymbolicDocumentBudget(()=>m.parseIntervalValueKeys(Array(514).fill('')))).toThrow(/batch limit/);
 });
 it('distinct interval key limit accumulates across batches and repeats do not consume distinct keys',()=>{
  expect(()=>m.withSymbolicDocumentBudget(()=>{
   for(let i=1;i<=m.SYMBOLIC_DOCUMENT_LIMITS.keys;i++)m.parseIntervalValueKey('2:'+i+'/1');
   m.parseIntervalValueKey('2:1/1');
   m.parseIntervalValueKey('2:20000/1');
  })).toThrow(/document interval key budget/);
  expect(m.parseIntervalValueKey('2:20000/1').terms.length).toBe(1);
 });
});

for(const [label,m] of [['source',source],['browser',browser]] as const)describe('B.03.5e integrated symbolic work '+label,()=>{
 it('charges repeated exact key materialization and numerical evaluation without resetting the document scope',()=>{
  const v=m.parseIntervalValueKey('2:-1/1;3:1/1');
  for(const operation of [()=>m.intervalValueKey(v),()=>m.evaluateIntervalValueCents(v)]){
   expect(()=>m.withSymbolicDocumentBudget(()=>{
    m.chargeSymbolicDocumentWork('termWork',m.SYMBOLIC_DOCUMENT_LIMITS.termWork-1);
    operation();
   })).toThrow(/document termWork/);
  }
  expect(m.intervalValueKey(v)).toBe('2:-1/1;3:1/1');
 });
});
