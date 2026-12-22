import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findIosVersionProblems, withMarketingVersion } from './iosVersion.ts';

const project = readFileSync('ios/WildKids.xcodeproj/project.pbxproj', 'utf8');
const xcconfig = '// note\nMARKETING_VERSION = 1.2.3\nCURRENT_PROJECT_VERSION = 1\n';

describe('the iOS version', () => {
  it('passes when the xcconfig carries the package version and the project reads it', () => {
    expect(findIosVersionProblems({ packageVersion: '1.2.3', xcconfig, project })).toEqual([]);
  });

  it('fails when package.json moved on without it', () => {
    expect(findIosVersionProblems({ packageVersion: '1.3.0', xcconfig, project })).toEqual([
      'ios/Version.xcconfig has MARKETING_VERSION "1.2.3" but package.json is "1.3.0".',
    ]);
  });

  it('fails when the project sets a version of its own, which would override the xcconfig', () => {
    const overriding = project.replace(
      'TARGETED_DEVICE_FAMILY',
      'MARKETING_VERSION = 0.1.0;\n\t\t\t\tTARGETED_DEVICE_FAMILY',
    );
    expect(findIosVersionProblems({ packageVersion: '1.2.3', xcconfig, project: overriding })).toEqual([
      'The Xcode project sets MARKETING_VERSION, which overrides ios/Version.xcconfig.',
    ]);
  });

  it('fails when a build configuration stops reading the xcconfig', () => {
    const detached = project.replace(/\n\t+baseConfigurationReference = \w+;/, '');
    expect(findIosVersionProblems({ packageVersion: '1.2.3', xcconfig, project: detached })).toEqual([
      'Both app build configurations must use ios/Version.xcconfig as their base configuration.',
    ]);
  });

  it('rewrites only the marketing version', () => {
    expect(withMarketingVersion(xcconfig, '2.0.0')).toBe(xcconfig.replace('1.2.3', '2.0.0'));
  });

  it('holds for the files in this repository', () => {
    const manifest: unknown = JSON.parse(readFileSync('package.json', 'utf8'));
    const packageVersion = String(Reflect.get(Object(manifest), 'version'));
    const committed = readFileSync('ios/Version.xcconfig', 'utf8');
    expect(findIosVersionProblems({ packageVersion, xcconfig: committed, project })).toEqual([]);
  });
});
