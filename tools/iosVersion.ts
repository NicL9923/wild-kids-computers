import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/**
 * package.json holds the version. The iPhone and iPad app reads it from ios/Version.xcconfig,
 * which `npm version` rewrites through this script, and `npm run check` fails when they differ.
 * Run with --write to copy the version over.
 */

const XCCONFIG = 'ios/Version.xcconfig';
const PROJECT = 'ios/WildKids.xcodeproj/project.pbxproj';
const SETTING = /^MARKETING_VERSION = (.*)$/m;

export function withMarketingVersion(xcconfig: string, version: string): string {
  return xcconfig.replace(SETTING, `MARKETING_VERSION = ${version}`);
}

export function findIosVersionProblems(input: { packageVersion: string; xcconfig: string; project: string }): string[] {
  const { packageVersion, xcconfig, project } = input;
  const problems: string[] = [];
  const version = SETTING.exec(xcconfig)?.[1];
  if (version !== packageVersion) {
    problems.push(`${XCCONFIG} has MARKETING_VERSION "${String(version)}" but package.json is "${packageVersion}".`);
  }
  for (const setting of ['MARKETING_VERSION', 'CURRENT_PROJECT_VERSION']) {
    if (project.includes(`${setting} = `)) {
      problems.push(`The Xcode project sets ${setting}, which overrides ${XCCONFIG}.`);
    }
  }
  const file = /(\w+) \/\* Version\.xcconfig \*\/ = \{isa = PBXFileReference/.exec(project)?.[1];
  const users = project.split(`baseConfigurationReference = ${String(file)};`).length - 1;
  if (users !== 2) {
    problems.push(`Both app build configurations must use ${XCCONFIG} as their base configuration.`);
  }
  return problems;
}

if (import.meta.main) {
  const root = process.cwd();
  const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
  const { version } = z.object({ version: z.string() }).parse(JSON.parse(read('package.json')));
  if (process.argv.includes('--write')) {
    writeFileSync(path.join(root, XCCONFIG), withMarketingVersion(read(XCCONFIG), version));
  }
  const problems = findIosVersionProblems({
    packageVersion: version,
    xcconfig: read(XCCONFIG),
    project: read(PROJECT),
  });
  if (problems.length > 0) {
    console.error('check:ios-version failed.');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log('check:ios-version passed.');
}
