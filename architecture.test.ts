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

describe('XenCore module boundary', () => {
  // XenCore uses nothing above it, in its modules or in their tests, so a clean checkout is enough to
  // test everything here. Relative paths, plus Node's own modules inside tests, are all it may import.
  it('imports nothing from XenSound, XenRoll, XenStudio or npm', () => {
    const packages = fs.readdirSync(path.join(rootDir, 'packages'));
    expect(packages.sort()).toEqual(['xen-math', 'xen-music', 'xen-project', 'xen-rhythm', 'xen-transport']);
    for (const pkg of packages) {
      const dir = path.join(rootDir, 'packages', pkg);
      for (const file of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
        if (!file.endsWith('.mjs')) continue;
        const code = fs.readFileSync(path.join(dir, file), 'utf8');
        const isTest = file.startsWith('tests' + path.sep);
        const specs = [...getImports(code), ...[...code.matchAll(/import\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '')];
        for (const spec of specs) {
          expect(spec, pkg + '/' + file).toMatch(isTest ? /^(\.|node:)/ : /^\./);
          expect(spec, pkg + '/' + file).not.toMatch(/xen-?(audio|sound|roll|studio)|apps\//i);
        }
      }
    }
  });

  // A page, a worker, a test and a server must all be able to use it.
  it('uses no browser or audio API', () => {
    const browser =
      /\b(localStorage|sessionStorage|indexedDB|navigator|requestAnimationFrame|HTMLElement|CanvasRenderingContext2D|\w*AudioContext)\b|\b(document|window)\s*\.\s*(document|location|body|head|querySelector|getElementById|createElement|addEventListener)/;
    for (const pkg of fs.readdirSync(path.join(rootDir, 'packages'))) {
      const dir = path.join(rootDir, 'packages', pkg);
      for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.mjs'))) {
        const code = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '');
        expect(browser.exec(code)?.[0], pkg + '/' + file).toBeUndefined();
      }
    }
  });
});
