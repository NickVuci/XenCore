import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import * as source from '../src/index';

const bundlePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/xen-tune-core.browser.js',
);

// The browser bundle is committed and copied into site repos, so it can fall
// behind the source without anything failing. This guard fails instead.
// Fix: npm run build:web, then commit the rebuilt bundle.
describe('browser bundle', () => {
  it('exports exactly what src/index exports', async () => {
    const bundle = (await import(pathToFileURL(bundlePath).href)) as Record<string, unknown>;
    expect(Object.keys(bundle).sort()).toEqual(Object.keys(source).sort());
  });

  it('agrees with the source on a known value', async () => {
    const bundle = (await import(pathToFileURL(bundlePath).href)) as typeof source;
    const fifth = bundle.parseFraction('3/2');
    expect(fifth.num).toBe(3n);
    expect(fifth.den).toBe(2n);
    expect(bundle.ratioToApproxNumber(fifth)).toBe(1.5);
  });
});
