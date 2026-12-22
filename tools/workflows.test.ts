import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MUTATION_SCOPES } from './mutationScopes.ts';
import { jobNeeds, jobsOutsideGate, otherRunners, unpinnedActions } from './workflowRules.ts';

const directory = path.resolve(import.meta.dirname, '..', '.github', 'workflows');
const read = (name: string) => readFileSync(path.join(directory, name), 'utf8');

describe('the GitHub workflows', () => {
  it.each(readdirSync(directory))('%s pins every action, uses free runners, and only reads', (name) => {
    const workflow = read(name);
    expect(unpinnedActions(workflow)).toEqual([]);
    expect(otherRunners(workflow)).toEqual([]);
    expect(workflow).toContain('\npermissions:\n  contents: read\n');
  });

  it('gathers every CI job under the one required check', () => {
    // The release job runs after the gate itself, only for a tag.
    expect(jobsOutsideGate(read('ci.yml'), 'ci-passed', ['release'])).toEqual([]);
  });

  it('drafts a release only after the required check passed', () => {
    expect(jobNeeds(read('ci.yml'), 'release')).toEqual(['ci-passed']);
  });

  it('runs every mutation scope', () => {
    const scopes = /^\s*scope: \[(.*)\]$/m.exec(read('mutation.yml'))?.[1]?.split(', ');
    expect(scopes).toEqual(Object.keys(MUTATION_SCOPES));
  });
});

describe('the workflow rules', () => {
  it('report an action pinned to a tag or a short SHA', () => {
    const workflow = `
      - uses: actions/checkout@v7
      - name: Cache
        uses: actions/cache@55cc834 # v6
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
      - uses: ./.github/actions/local
`;
    expect(unpinnedActions(workflow)).toEqual(['actions/checkout@v7', 'actions/cache@55cc834']);
  });

  it('report larger, self-hosted, and grouped runners, in a matrix too', () => {
    const workflow = `
    runs-on: ubuntu-24.04
    runs-on: macos-26-xlarge
    runs-on: macos-26-large
    runs-on: macos-26-intel
    runs-on: [self-hosted, linux]
    runs-on:
      group: big
    runs-on: \${{ matrix.os }}
        os: [ubuntu-24.04-arm, windows-latest-8-cores]
`;
    expect(otherRunners(workflow)).toEqual([
      'macos-26-xlarge',
      'macos-26-large',
      '[self-hosted, linux]',
      '',
      'windows-latest-8-cores',
    ]);
  });

  it('report a job the gate does not wait for', () => {
    const workflow = `
jobs:
  lint:
    runs-on: ubuntu-24.04
  forgotten:
    runs-on: ubuntu-24.04
  gate:
    needs: [lint]
  release:
    needs: [lint]
`;
    expect(jobsOutsideGate(workflow, 'gate', ['release'])).toEqual(['forgotten']);
  });

  it('do not lend a gate without needs the needs of the job after it', () => {
    const workflow = `
jobs:
  lint:
    runs-on: ubuntu-24.04
  gate:
    runs-on: ubuntu-24.04
  release:
    needs: [lint]
`;
    expect(jobsOutsideGate(workflow, 'gate', ['release'])).toEqual(['lint']);
  });
});
