export const MIN_FREQUENCY = 15;
export const MAX_FREQUENCY = 16000;
export const isAudibleFrequency = frequency =>
  Number.isFinite(frequency) && frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY;
