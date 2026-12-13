import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const srcDir = path.join(rootDir, 'src');

const importRegex = /from\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;

const readAllTsFiles = (dir: string): string[] => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...readAllTsFiles(fullPath));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(fullPath);
    }
  }

  return files;
};

const getImports = (content: string): string[] => {
  const imports: string[] = [];
  for (const match of content.matchAll(importRegex)) {
    const spec = match[1] ?? match[2];
    if (spec) {
      imports.push(spec.replace(/\\/g, '/'));
    }
  }
  return imports;
};

const violatesCore = (spec: string): boolean => {
  const normalized = `/${spec.replace(/\\/g, '/')}`;
  return (
    /\/eval(\/|$)/.test(normalized) ||
    /\/convert\/universal(\/|$)/.test(normalized) ||
    /\/convert\/approx(\/|$)/.test(normalized) ||
    /\/notations(\/|$)/.test(normalized) ||
    /\/scales(\/|$)/.test(normalized)
  );
};

const violatesExact = (spec: string): boolean => {
  const normalized = `/${spec.replace(/\\/g, '/')}`;
  return /\/eval(\/|$)/.test(normalized);
};

describe('architecture guards', () => {
  it('prevents forbidden imports in core', () => {
    const coreDir = path.join(srcDir, 'core');
    const files = readAllTsFiles(coreDir);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const imports = getImports(content);
      for (const spec of imports) {
        expect(violatesCore(spec)).toBe(false);
      }
    }
  });

  it('prevents eval imports in convert/exact', () => {
    const exactDir = path.join(srcDir, 'convert', 'exact');
    const files = readAllTsFiles(exactDir);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const imports = getImports(content);
      for (const spec of imports) {
        expect(violatesExact(spec)).toBe(false);
      }
    }
  });
});

describe('temperament exactness', () => {
  it('keeps mapping and lattice operations independent of numerical tuning', () => {
    for (const file of readAllTsFiles(path.join(srcDir, 'temperament'))) {
      if (file.includes(path.sep + 'approx' + path.sep)) continue;
      for (const spec of getImports(fs.readFileSync(file, 'utf8')))
        expect(spec).not.toMatch(/\/(approx|eval)\//);
    }
  });
});
