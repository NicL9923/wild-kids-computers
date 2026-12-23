import { describe, expect, it } from 'vitest';
import { findNodePinProblems } from './checkNodeVersion.ts';

function input(
  change: {
    nodeVersionFile?: string;
    engines?: unknown;
    devEngines?: unknown;
    typesNode?: string | undefined;
    subPackages?: ReadonlyArray<{ path: string; packageJson: unknown }>;
  } = {},
) {
  const typesNode = 'typesNode' in change ? change.typesNode : '26.6.12';
  return {
    nodeVersionFile: change.nodeVersionFile ?? '26.15.1\n',
    packageJson: {
      engines: 'engines' in change ? change.engines : { node: '26.15.1' },
      devEngines: 'devEngines' in change ? change.devEngines : { runtime: { name: 'node', version: '26.15.1' } },
      devDependencies: typesNode === undefined ? {} : { '@types/node': typesNode },
    },
    subPackages: change.subPackages ?? [
      { path: 'tools/emoji/package.json', packageJson: { engines: { node: '26.15.1' } } },
      { path: 'tools/voice/package.json', packageJson: { engines: { node: '26.15.1' } } },
    ],
  };
}

describe('findNodePinProblems', () => {
  it('accepts matching pins', () => {
    expect(findNodePinProblems(input())).toEqual([]);
  });

  it.each([
    ['engines pins another patch', { engines: { node: '26.12.1' } }, 'engines.node is "26.12.1"'],
    ['engines uses a range', { engines: { node: '>=26' } }, 'engines.node is ">=26"'],
    ['engines is missing', { engines: undefined }, 'engines.node is "undefined"'],
    ['devEngines pins another patch', { devEngines: { runtime: { version: '26.12.1' } } }, 'version is "26.12.1"'],
    ['devEngines is missing', { devEngines: undefined }, 'devEngines.runtime.version is "undefined"'],
    ['.node-version is a range', { nodeVersionFile: 'lts/*' }, '.node-version must hold one exact version'],
    ['@types/node is another major', { typesNode: '24.19.2' }, '@types/node is "24.19.2"'],
    ['@types/node is missing', { typesNode: undefined }, '@types/node is "undefined"'],
    [
      'a sub-package engines pins another version',
      { subPackages: [{ path: 'tools/voice/package.json', packageJson: { engines: { node: '24.22.2' } } }] },
      'tools/voice/package.json engines.node is "24.22.2"',
    ],
  ])('reports when %s', (_label, change, reason) => {
    expect(findNodePinProblems(input(change))).toContainEqual(expect.stringContaining(reason));
  });

  it('rejects a package.json whose engines field is not an object', () => {
    expect(() => findNodePinProblems(input({ engines: '26.15.1' }))).toThrow(/engines/);
  });
});
