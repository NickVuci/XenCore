import { abs, gcd, normalizeSign } from './bigint';
import { InvariantViolationError, NonExactOperationError } from './errors';

// Persistence-scoped exact rational guard. Ordinary mathematical calls keep
// their established behavior; input and intermediate sizes are bounded only
// during a synchronous document validation operation.
export const RATIONAL_DOCUMENT_LIMITS=Object.freeze({intermediateBits:16384,workBits:536870912});
let rationalDocumentWork:number|null=null;
export function withRationalDocumentBudget<T>(operation:()=>T):T{
 if(rationalDocumentWork!==null||typeof operation!=='function')throw new InvariantViolationError('Invalid or nested rational document budget.');
 rationalDocumentWork=0;
 try{const result=operation();if(result&&typeof (result as {then?:unknown}).then==='function')throw new InvariantViolationError('Rational document budget must be synchronous.');return result;}
 finally{rationalDocumentWork=null;}
}
function rdBits(n:bigint){return (n<0n?-n:n).toString(2).length;}
function rdCharge(cost:number){
 if(rationalDocumentWork===null)return;
 rationalDocumentWork+=cost;if(rationalDocumentWork>RATIONAL_DOCUMENT_LIMITS.workBits)throw new InvariantViolationError('Rational document arithmetic work limit exceeded.');
}
function rdSize(...values:bigint[]){
 if(rationalDocumentWork===null)return;
 const bits=values.map(rdBits);if(bits.some(n=>n>RATIONAL_DOCUMENT_LIMITS.intermediateBits))throw new InvariantViolationError('Rational document intermediate size limit exceeded.');
 rdCharge(bits.reduce((a,b)=>a+b,0));
}
function rdBinary(a:BigRational,b:BigRational){
 if(rationalDocumentWork===null)return;
 rdSize(a.num,a.den,b.num,b.den);
 const max=Math.max(rdBits(a.num)+rdBits(b.den),rdBits(b.num)+rdBits(a.den),rdBits(a.num)+rdBits(b.num),rdBits(a.den)+rdBits(b.den))+1;
 if(max>RATIONAL_DOCUMENT_LIMITS.intermediateBits)throw new InvariantViolationError('Rational document intermediate size limit exceeded.');
}
function rdGcd(a:bigint,b:bigint):bigint{
 if(rationalDocumentWork===null)return gcd(a,b);
 rdSize(a,b);while(b!==0n){rdCharge(rdBits(a)+rdBits(b));const r=a%b;a=b;b=r;}return a;
}

export class BigRational {
  private readonly _num: bigint;
  private readonly _den: bigint;

  private constructor(num: bigint, den: bigint) {
    this._num = num;
    this._den = den;
  }

  public static from(num: bigint, den: bigint = 1n): BigRational {
    rdSize(num,den);
    if (den === 0n) {
      throw new InvariantViolationError('Denominator must not be zero.');
    }

    const signed = normalizeSign(num, den);
    if (signed.num === 0n) {
      return new BigRational(0n, 1n);
    }

    const divisor = rdGcd(abs(signed.num), signed.den);
    return new BigRational(signed.num / divisor, signed.den / divisor);
  }

  public static fromInt(value: bigint | number): BigRational {
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value)) {
        throw new NonExactOperationError('Number input must be a safe integer.');
      }
      return BigRational.from(BigInt(value));
    }

    return BigRational.from(value);
  }

  public get num(): bigint {
    return this._num;
  }

  public get den(): bigint {
    return this._den;
  }

  public add(other: BigRational): BigRational {
    rdBinary(this,other);
    return BigRational.from(
      this._num * other._den + other._num * this._den,
      this._den * other._den,
    );
  }

  public sub(other: BigRational): BigRational {
    rdBinary(this,other);
    return BigRational.from(
      this._num * other._den - other._num * this._den,
      this._den * other._den,
    );
  }

  public mul(other: BigRational): BigRational {
    rdBinary(this,other);
    const g1 = rdGcd(abs(this._num), other._den);
    const g2 = rdGcd(abs(other._num), this._den);

    const leftNum = this._num / g1;
    const rightDen = other._den / g1;
    const rightNum = other._num / g2;
    const leftDen = this._den / g2;

    return BigRational.from(leftNum * rightNum, leftDen * rightDen);
  }

  public div(other: BigRational): BigRational {
    rdBinary(this,other);
    if (other._num === 0n) {
      throw new InvariantViolationError('Division by zero.');
    }

    const g1 = rdGcd(abs(this._num), abs(other._num));
    const g2 = rdGcd(this._den, other._den);

    const leftNum = this._num / g1;
    const rightNum = other._num / g1;
    const leftDen = this._den / g2;
    const rightDen = other._den / g2;

    return BigRational.from(leftNum * rightDen, leftDen * rightNum);
  }

  public neg(): BigRational {
    return new BigRational(-this._num, this._den);
  }

  public inv(): BigRational {
    if (this._num === 0n) {
      throw new InvariantViolationError('Cannot invert zero.');
    }

    return BigRational.from(this._den, this._num);
  }

  public abs(): BigRational {
    if (this._num >= 0n) {
      return this;
    }

    return new BigRational(-this._num, this._den);
  }

  public cmp(other: BigRational): -1 | 0 | 1 {
    rdBinary(this,other);
    const left = this._num * other._den;
    const right = other._num * this._den;

    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  }

  public eq(other: BigRational): boolean {
    return this.cmp(other) === 0;
  }

  public toFractionString(): string {
    return `${this._num}/${this._den}`;
  }

  public toString(): string {
    return this.toFractionString();
  }
}
