import {describe,it,expect} from 'vitest';
import {BigRational,ratioToApproxNumber} from '../src/index';
import * as browser from '../public/xen-tune-core.browser.js';
describe('large rational numerical conversion',()=>{
  const huge=1n<<2000n;
  it('evaluates finite quotients without separately overflowing operands',()=>{
    for(const [n,d,expected] of [[3n*huge+1n,2n*huge,1.5],[huge+1n,huge,1],[huge+1n,huge*3n,1/3]] as const){
      expect(ratioToApproxNumber(BigRational.from(n,d))).toBe(expected);
      expect(browser.ratioToApproxNumber(browser.BigRational.from(n,d))).toBe(expected);
    }
  });
  it('handles normal/subnormal boundaries and round-to-even',()=>{
    expect(ratioToApproxNumber(BigRational.from(huge+1n,huge<<1074n))).toBe(Number.MIN_VALUE);
    expect(ratioToApproxNumber(BigRational.from(huge+1n,huge<<1075n))).toBe(Number.MIN_VALUE);
    expect(ratioToApproxNumber(BigRational.from((huge<<1023n)+1n,huge))).toBe(2**1023);
    expect(()=>ratioToApproxNumber(BigRational.from(huge+1n,huge<<1076n))).toThrow();
    expect(()=>ratioToApproxNumber(BigRational.from((huge<<1024n)+1n,huge))).toThrow();
    expect(()=>ratioToApproxNumber(BigRational.from(-huge-1n,huge))).toThrow();
  });
});
