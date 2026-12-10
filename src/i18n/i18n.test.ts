import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import ur from './locales/ur.json';

// Every t('key') used in the code must exist in English AND Urdu, and the two
// files must have exactly the same keys (no screen half-translated).

type Tree = { [k: string]: string | Tree };
const flatten = (o: Tree, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [p + k] : flatten(v, `${p}${k}.`)));
const base = (k: string) => k.replace(/_(one|other|zero|two|few|many)$/, '');

// Every source file as text (Vite reads them; no Node APIs needed).
const sources = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('translations', () => {
  const enKeys = new Set(flatten(en as Tree));
  const urKeys = new Set(flatten(ur as Tree));
  const enBase = new Set([...enKeys].map(base));
  const urBase = new Set([...urKeys].map(base));

  it('English and Urdu have the same keys', () => {
    expect([...enBase].filter((k) => !urBase.has(k))).toEqual([]);
    expect([...urBase].filter((k) => !enBase.has(k))).toEqual([]);
  });

  it('every key used in the code exists', () => {
    const used = new Set<string>();
    for (const src of Object.values(sources)) {
      for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) used.add(m[1]);
      for (const m of src.matchAll(/\bi18nKey="([a-zA-Z0-9_.]+)"/g)) used.add(m[1]);
    }
    const missing = [...used].filter((k) => !enBase.has(k) || !urBase.has(k));
    expect(missing).toEqual([]);
  });
});
