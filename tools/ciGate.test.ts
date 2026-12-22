import { describe, expect, it } from 'vitest';
import { gateProblems, type NeededJob } from './ciGate.ts';

const passed: NeededJob = { result: 'success' };
const skipped: NeededJob = { result: 'skipped' };
const changes = (code: string): NeededJob => ({ result: 'success', outputs: { code } });

describe('the CI passed gate', () => {
  it('passes a code change when every job passed', () => {
    expect(gateProblems({ changes: changes('true'), static: passed, unit: passed, ios: passed })).toEqual([]);
  });

  it('passes a docs-only change whose code jobs were skipped', () => {
    expect(gateProblems({ changes: changes('false'), static: passed, unit: skipped, ios: skipped })).toEqual([]);
  });

  it.each(['failure', 'cancelled'])('stops a %s job, with code or without', (result) => {
    for (const code of ['true', 'false']) {
      expect(gateProblems({ changes: changes(code), static: passed, unit: { result } })).toEqual([`unit: ${result}`]);
    }
  });

  it('stops a code change with a skipped job', () => {
    expect(gateProblems({ changes: changes('true'), static: passed, unit: passed, e2e: skipped })).toEqual([
      'e2e: skipped',
    ]);
  });

  it.each(['changes', 'static'])('needs %s to run, even for a docs-only change', (job) => {
    const needs = { changes: changes('false'), static: passed, [job]: { ...changes('false'), result: 'skipped' } };
    expect(gateProblems(needs)).toContain(`${job}: skipped`);
  });

  it('stops a run that could not tell whether code changed', () => {
    expect(gateProblems({ changes: changes(''), static: passed, unit: skipped })).toEqual([
      'changes did not say whether code changed',
      'unit: skipped',
    ]);
    expect(gateProblems({ static: passed })).toContain('changes did not run');
  });
});
