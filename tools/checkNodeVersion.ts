import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/**
 * Node is pinned in three places: .node-version, which fnm, CI, and other version managers
 * read; package.json engines, which npm enforces at install through engine-strict in .npmrc; and
 * package.json devEngines, which makes every `npm run` on another version say so. Paint goldens
 * depend on Node's math library, so they must agree. @types/node must match the major version,
 * or code can type check against Node APIs that do not exist at runtime.
 */

const packageJsonSchema = z.object({
  engines: z.object({ node: z.string().optional() }).optional(),
  devEngines: z.object({ runtime: z.object({ version: z.string() }).optional() }).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
});

export function findNodePinProblems(input: {
  nodeVersionFile: string;
  packageJson: unknown;
  subPackages?: ReadonlyArray<{ path: string; packageJson: unknown }>;
}): string[] {
  const pkg = packageJsonSchema.parse(input.packageJson);
  const problems: string[] = [];
  const pinned = input.nodeVersionFile.trim();
  if (!/^\d+\.\d+\.\d+$/.test(pinned)) {
    problems.push(`.node-version must hold one exact version such as 26.15.1, found "${pinned}".`);
  }

  const engine = pkg.engines?.node;
  if (engine !== pinned) {
    problems.push(`package.json engines.node is "${String(engine)}" but .node-version is "${pinned}".`);
  }

  const developing = pkg.devEngines?.runtime?.version;
  if (developing !== pinned) {
    problems.push(
      `package.json devEngines.runtime.version is "${String(developing)}" but .node-version is "${pinned}".`,
    );
  }

  for (const subPackage of input.subPackages ?? []) {
    const subPkg = packageJsonSchema.parse(subPackage.packageJson);
    const subEngine = subPkg.engines?.node;
    if (subEngine !== pinned) {
      problems.push(`${subPackage.path} engines.node is "${String(subEngine)}" but .node-version is "${pinned}".`);
    }
  }

  const pinnedMajor = pinned.split('.')[0];
  const typesNode = pkg.devDependencies?.['@types/node'];
  if (typesNode?.split('.')[0] !== pinnedMajor) {
    problems.push(
      `@types/node is "${String(typesNode)}" but Node is ${pinned}. Use the latest @types/node ${pinnedMajor}.x.`,
    );
  }
  return problems;
}

const SUB_PACKAGE_PATHS = ['tools/emoji/package.json', 'tools/voice/package.json'] as const;

if (import.meta.main) {
  const root = process.cwd();
  const problems = findNodePinProblems({
    nodeVersionFile: readFileSync(path.join(root, '.node-version'), 'utf8'),
    packageJson: JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as unknown,
    subPackages: SUB_PACKAGE_PATHS.map((relPath) => ({
      path: relPath,
      packageJson: JSON.parse(readFileSync(path.join(root, relPath), 'utf8')) as unknown,
    })),
  });
  if (problems.length > 0) {
    console.error('check:node-version failed.');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log('check:node-version passed.');
}
