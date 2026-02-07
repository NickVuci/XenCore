import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

const readPackageJson = (): Record<string, unknown> => {
  const pkgPath = path.join(rootDir, 'package.json');
  const raw = fs.readFileSync(pkgPath, 'utf8');
  return JSON.parse(raw) as Record<string, unknown>;
};

describe('public API boundary', () => {
  it('exports only the root entry point', () => {
    const pkg = readPackageJson();
    const exportsField = pkg.exports;

    if (exportsField && typeof exportsField === 'object') {
      const exportKeys = Object.keys(exportsField as Record<string, unknown>);
      expect(exportKeys).toEqual(['.']);
      return;
    }

    expect(exportsField).toBeDefined();
  });

  it('maps root export to dist/index', () => {
    const pkg = readPackageJson();
    const exportsField = pkg.exports as Record<string, unknown> | undefined;
    const rootExport = exportsField?.['.'] as Record<string, unknown> | undefined;

    expect(rootExport?.types).toBe('./dist/index.d.ts');
    expect(rootExport?.default).toBe('./dist/index.js');
  });
});
