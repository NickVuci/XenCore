// TODO: Define error hierarchy for core invariants.
export interface CoreErrorSpec {}

export class InvariantViolationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'InvariantViolationError';
  }
}

export class NonExactOperationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'NonExactOperationError';
  }
}
