import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { checkDocs } from './checkDocs.ts';

let root: string;
const budgets = { 'AGENTS.md': 2, 'README.md': 1, 'docs/guide.md': 3 };

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'docs-'));
  mkdirSync(path.join(root, 'docs'));
  writeFileSync(path.join(root, 'AGENTS.md'), 'Use tokens');
  writeFileSync(path.join(root, 'README.md'), 'Introduction');
  writeFileSync(path.join(root, 'docs/guide.md'), '| L’été | re-check | 42 |');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it('counts words independent of wrapping and table markup without budgeting historical records', () => {
  writeFileSync(path.join(root, 'docs/decisions.md'), 'Historical record');
  expect(checkDocs(root, budgets)).toEqual([]);
  expect(checkDocs(root, { ...budgets, 'docs/guide.md': 2 })).toEqual([
    'docs/guide.md has 3 words, above its budget of 2.',
  ]);
});

it('flags nested guides without budgets, deleted guides and out-of-order entries', () => {
  mkdirSync(path.join(root, 'docs/new'));
  writeFileSync(path.join(root, 'docs/new/start.md'), 'Getting started');
  expect(checkDocs(root, { ...budgets, 'OLD.md': 3 })).toEqual([
    'Sort tools/docBudgets.json by path.',
    'OLD.md has a stale word budget.',
    'docs/new/start.md needs a word budget in tools/docBudgets.json.',
  ]);
});

it('refuses a symlink to another tree', () => {
  symlinkSync(root, path.join(root, 'docs/loop'), 'junction');
  expect(checkDocs(root, budgets)).toEqual(['docs/loop must not be a symlink.']);
});

it.each([-1, 0, 0.5, '3', null])('rejects invalid budget %j', (limit) => {
  expect(() => checkDocs(root, { ...budgets, 'docs/guide.md': limit })).toThrow(/docs\/guide.md/);
});
