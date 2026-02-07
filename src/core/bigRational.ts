import { abs, gcd, normalizeSign } from './bigint';
import { InvariantViolationError, NonExactOperationError } from './errors';

export class BigRational {
  private readonly _num: bigint;
  private readonly _den: bigint;

  private constructor(num: bigint, den: bigint) {
    this._num = num;
    this._den = den;
  }

  public static from(num: bigint, den: bigint = 1n): BigRational {
    if (den === 0n) {
      throw new InvariantViolationError('Denominator must not be zero.');
    }

    const signed = normalizeSign(num, den);
    if (signed.num === 0n) {
      return new BigRational(0n, 1n);
    }

    const divisor = gcd(abs(signed.num), signed.den);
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
    return BigRational.from(
      this._num * other._den + other._num * this._den,
      this._den * other._den,
    );
  }

  public sub(other: BigRational): BigRational {
    return BigRational.from(
      this._num * other._den - other._num * this._den,
      this._den * other._den,
    );
  }

  public mul(other: BigRational): BigRational {
    const g1 = gcd(abs(this._num), other._den);
    const g2 = gcd(abs(other._num), this._den);

    const leftNum = this._num / g1;
    const rightDen = other._den / g1;
    const rightNum = other._num / g2;
    const leftDen = this._den / g2;

    return BigRational.from(leftNum * rightNum, leftDen * rightDen);
  }

  public div(other: BigRational): BigRational {
    if (other._num === 0n) {
      throw new InvariantViolationError('Division by zero.');
    }

    const g1 = gcd(abs(this._num), abs(other._num));
    const g2 = gcd(this._den, other._den);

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
