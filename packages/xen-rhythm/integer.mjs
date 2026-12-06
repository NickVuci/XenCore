// Number -> BigInt for exact ordinals and counts. Always through the decimal
// string: an optimised BigInt(number) in one browser engine returned unrelated
// values once hot (e.g. 14 -> 4576571499686658062), corrupting guide ordinals.
export function bigInt(n){
 if(!Number.isSafeInteger(n))throw new RangeError('Expected a safe integer.');
 return BigInt(String(n));
}
