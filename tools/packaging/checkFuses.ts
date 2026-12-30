import { existsSync } from 'node:fs';
import { type FuseConfig, FuseState, FuseV1Options, FuseVersion, getCurrentFuseWire } from '@electron/fuses';

/**
 * Reads the Electron fuse wire back from a packaged executable or macOS `.app` bundle and fails
 * when any fuse does not match the hardening configured in `electron-builder.yml`.
 *
 *   node tools/packaging/checkFuses.ts <executable-or-app>
 */

/** Expected fuse settings, keyed by their `electron-builder.yml` property name. */
export const EXPECTED_FUSES = {
  runAsNode: [FuseV1Options.RunAsNode, false],
  enableCookieEncryption: [FuseV1Options.EnableCookieEncryption, true],
  enableNodeOptionsEnvironmentVariable: [FuseV1Options.EnableNodeOptionsEnvironmentVariable, false],
  enableNodeCliInspectArguments: [FuseV1Options.EnableNodeCliInspectArguments, false],
  enableEmbeddedAsarIntegrityValidation: [FuseV1Options.EnableEmbeddedAsarIntegrityValidation, true],
  onlyLoadAppFromAsar: [FuseV1Options.OnlyLoadAppFromAsar, true],
  grantFileProtocolExtraPrivileges: [FuseV1Options.GrantFileProtocolExtraPrivileges, false],
} as const satisfies Record<string, readonly [FuseV1Options, boolean]>;

function fuseStateLabel(state: FuseState | undefined): string {
  if (state === undefined) return 'missing';
  switch (state) {
    case FuseState.DISABLE:
      return 'disabled';
    case FuseState.ENABLE:
      return 'enabled';
    case FuseState.REMOVED:
      return 'removed';
    case FuseState.INHERIT:
      return 'inherit';
  }
}

export type FuseWire = Omit<FuseConfig<FuseState>, 'version'> & { readonly version: string };

export function fuseProblems(wire: FuseWire): string[] {
  const expectedVersion: string = FuseVersion.V1;
  if (wire.version !== expectedVersion) {
    return [`unsupported fuse wire version: ${wire.version}`];
  }
  const problems: string[] = [];
  for (const [name, [option, wantEnabled]] of Object.entries(EXPECTED_FUSES)) {
    const actual = wire[option];
    const expected = wantEnabled ? FuseState.ENABLE : FuseState.DISABLE;
    if (actual !== expected) {
      problems.push(`fuse ${name} is ${fuseStateLabel(actual)}, expected ${fuseStateLabel(expected)}`);
    }
  }
  return problems;
}

if (import.meta.main) {
  const target = process.argv[2];
  if (target === undefined || !existsSync(target)) {
    console.error('Usage: node tools/packaging/checkFuses.ts <executable-or-app>');
    process.exit(2);
  }
  const wire = await getCurrentFuseWire(target);
  const problems = fuseProblems(wire);
  if (problems.length > 0) {
    console.error(`Fuse check of ${target} failed:`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log(`Fuse check passed: ${target} matches all ${Object.keys(EXPECTED_FUSES).length} expected fuses.`);
}
