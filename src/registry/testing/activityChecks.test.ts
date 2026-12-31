import { describe, expect, it } from 'vitest';
import {
  defineActivity,
  type ActivityDefinition,
  type ActivityInputDefinition,
} from '../../core/activityKit/defineActivity.ts';
import { defineStrings } from '../../core/strings/defineStrings.ts';
import {
  checkActivity,
  checkActivityFollows,
  checkActivityLoad,
  checkNotHollow,
  findTaughtPointerHandlers,
  importedSources,
  orphanSpecs,
  stepFilesMismatch,
  type ActivityFacts,
} from './activityChecks.ts';

const strings = defineStrings('checks-fixture', {
  title: { text: 'Fixture' },
  goal: { text: 'Moves a thing.', silent: 'parent' },
  instruction: { text: 'Move it.' },
});

const MODULE = '/src/features/computer-skills/activities/pack-it/activity.ts';
const DIR = 'src/features/computer-skills/activities/pack-it';

type Input = ActivityInputDefinition<unknown, never, { id: string }>;

function definition(change: Partial<Record<string, unknown>> = {}): ActivityDefinition {
  const input: Input = {
    id: 'pack-it',
    area: 'computer-skills',
    order: 1,
    bands: ['band-3-5'],
    goal: strings.goal,
    title: strings.title,
    icon: { emoji: 'basket' },
    inputs: ['drag'],
    instruction: strings.instruction,
    load: () => Promise.resolve({ default: () => null }),
    kind: 'rounds',
    difficulty: { 'band-3-5': { min: 1, max: 3 } },
    roundsPerSession: 3,
    generateLevel: (seed: number, difficulty: number) => ({ seed, difficulty }),
  };
  return defineActivity({ ...input, ...change });
}

const HOOK_IMPORT = "import { useCarry } from '../../../../activityShell/carry/useCarry.ts';";
const LISTED = {
  file: 'e2e/activities/pack-it.spec.ts',
  line: 1,
  column: 1,
  tags: ['click-to-place'],
  tests: [{ expectedStatus: 'passed' as const }],
};

function facts(change: Partial<ActivityFacts> = {}): ActivityFacts {
  return {
    modulePath: MODULE,
    definition: definition(),
    sources: [
      { path: `${DIR}/activity.ts`, text: "import { strings } from './strings.ts';" },
      { path: `${DIR}/level.ts`, text: "import { createRandom } from '../../../../core/activityKit/random.ts';" },
      {
        path: `${DIR}/PackItActivity.tsx`,
        text: `${HOOK_IMPORT} const carry = useCarry<string>(kit, { kind: "targets" });`,
      },
    ],
    hasLevelTest: true,
    readSource: () => null,
    listedSpecs: [LISTED],
    e2eSpec:
      "test('@click-to-place puts the apple in the basket', async () => { await expect(apple).toBeVisible(); });",
    stepFiles: null,
    artExists: () => true,
    ...change,
  };
}

function sequence(steps: readonly string[]): ActivityDefinition {
  const base = definition();
  if (base.kind !== 'rounds') throw new Error('The fixture is a rounds activity');
  const { difficulty: _d, roundsPerSession: _r, ...rest } = base;
  return defineActivity({
    ...rest,
    kind: 'sequence',
    steps: steps.map((id) => ({ id })),
    stepsDirectory: '../../steps',
    generateLevel: (_seed: number, step: number) => step,
  });
}

describe('checkNotHollow', () => {
  const SPEC = `
    await expectInstructionSpoken(page, strings.instruction);
    await saveBandScreenshot(page, band, activity.id);
    await expectAccessible(page);
    await expect(stage).toHaveAttribute('data-resting', 'true');
  `;
  const component = { path: `${DIR}/PackItActivity.tsx`, text: 'const done = () => kit.roundComplete();' };
  const check = (change: Partial<Parameters<typeof checkNotHollow>[0]> = {}) =>
    checkNotHollow({
      definition: definition(),
      components: [component],
      readSource: () => null,
      e2eSpec: SPEC,
      ...change,
    });

  it('passes a spec with every check and a component that ends its rounds', () => {
    expect(check()).toEqual([]);
  });

  it.each([
    ['await expectAccessible(page);', /never checks accessibility/],
    ['await saveBandScreenshot(page, band, activity.id);', /never saves a review screenshot/],
    ['await expectInstructionSpoken(page, strings.instruction);', /never checks what was spoken/],
    ["await expect(stage).toHaveAttribute('data-resting', 'true');", /never finishes a round/],
  ])('fails a spec without %s, even when a comment holds it', (line, reason) => {
    for (const e2eSpec of [SPEC.replace(line, ''), SPEC.replace(line, `// ${line}`)]) {
      expect(check({ e2eSpec })).toEqual([expect.stringMatching(reason)]);
    }
  });

  it('fails an activity whose component never ends a round', () => {
    const text = '// kit.roundComplete()';
    expect(check({ components: [{ ...component, text }] })).toEqual([expect.stringContaining('kit.roundComplete')]);
  });

  it('follows the component’s imports to the code that ends the round', () => {
    const shared = {
      path: 'src/features/computer-skills/desk/useDesk.ts',
      text: 'export const useDesk = (kit) => () => kit.roundComplete();',
    };
    const components = [{ ...component, text: "import { useDesk } from '../../desk/useDesk.ts';" }];
    expect(check({ components, readSource: (at) => (at === shared.path ? shared : null) })).toEqual([]);
  });

  it('asks no finished round of free play', () => {
    const base = definition();
    if (base.kind !== 'rounds') throw new Error('The fixture is a rounds activity');
    const { difficulty: _d, roundsPerSession: _r, ...rest } = base;
    const free = defineActivity({ ...rest, kind: 'free', generateLevel: () => null });
    const e2eSpec = SPEC.replace("await expect(stage).toHaveAttribute('data-resting', 'true');", '');
    expect(check({ definition: free, components: [], e2eSpec })).toEqual([]);
  });
});

describe('checkActivity', () => {
  it('passes a well-formed activity', () => {
    expect(checkActivity(facts())).toEqual([]);
  });

  it.each<[string, Partial<ActivityFacts>, RegExp]>([
    [
      'an id that is not its directory',
      { modulePath: MODULE.replace('pack-it/', 'pack-up/') },
      /must match its directory/,
    ],
    [
      'an activity under another area',
      { modulePath: MODULE.replace('computer-skills', 'early-learning') },
      /area computer-skills lives under src\/features\/computer-skills/,
    ],
    ['no end-to-end spec', { e2eSpec: null }, /e2e\/activities\/pack-it\.spec\.ts is missing/],
    ['no level test', { hasLevelTest: false }, /level\.test\.ts is missing/],
    [
      'no component file',
      { sources: [{ path: `${DIR}/useCarryThing.ts`, text: 'useCarry(kit, x)' }] },
      /<Name>Activity\.tsx is missing/,
    ],
    [
      'a drag without useCarry',
      { sources: [{ path: `${DIR}/PackItActivity.tsx`, text: '<div onPointerMove={move} />' }] },
      /must move things with useCarry/,
    ],
    ['a drag without a "click to place" test', { listedSpecs: [] }, /needs a runnable "click to place"/],
    [
      'missing icon art',
      { definition: definition({ icon: { art: 'pack-it/basket' } }), artExists: () => false },
      /icon art "pack-it\/basket"/,
    ],
  ])('fails %s', (_label, change, reason) => {
    const found = checkActivity(facts(change));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(reason);
  });

  it.each([
    ['a registry', "import { puzzles } from '../../../../registry/robotPuzzles.ts';", 'a registry'],
    ['an asset', "import art from '../../../../../assets/art/x.svg';", 'an asset'],
    ['CSS', "import './packIt.css';", 'CSS'],
    ['React', "import { useState } from 'react';", 'React'],
    ['a component', "export { default } from './PackItActivity.tsx';", 'a component'],
  ])('fails when level.ts imports %s', (_label, text, what) => {
    const sources = [
      ...facts().sources.filter((file) => !file.path.endsWith('level.ts')),
      { path: `${DIR}/level.ts`, text },
    ];
    expect(checkActivity(facts({ sources }))).toEqual([
      `pack-it: level.ts imports ${what} (${JSON.stringify(text.match(/['"]([^'"]+)['"]/)?.[1])}).`,
    ]);
  });

  it('fails when level.ts transitively imports a forbidden module through a local helper', () => {
    const helper = {
      path: `${DIR}/helper.ts`,
      text: "import { shared } from '../../shared/bad.ts'; export const v = shared;",
    };
    const bad = {
      path: 'src/features/computer-skills/shared/bad.ts',
      text: "import { puzzles } from '../../../registry/robotPuzzles.ts'; export const shared = puzzles;",
    };
    const sources = [
      ...facts().sources.filter((file) => !file.path.endsWith('level.ts')),
      { path: `${DIR}/level.ts`, text: "import { v } from './helper.ts'; export const x = v;" },
      helper,
    ];
    const readSource = (filePath: string) => (filePath === bad.path ? bad : null);
    expect(checkActivity(facts({ sources, readSource }))).toEqual([
      `pack-it: ${bad.path} imports a registry ("../../../registry/robotPuzzles.ts").`,
    ]);
  });

  it.each([
    '// useCarry(kit, x)',
    '/* useCarry<string>(kit, x) */',
    'const example = "useCarry(kit, x)";',
    'const example = `useCarry<string>(kit, x)`;',
    'function example() { function useCarry() {} }',
    'const example = fake.useCarry(kit, x);',
  ])('rejects a component with no hook call: %s', (text) => {
    const sources = [{ path: `${DIR}/PackItActivity.tsx`, text: `${HOOK_IMPORT}\n${text}` }];
    expect(checkActivity(facts({ sources }))).toEqual([
      'pack-it: an activity with drag in inputs must move things with useCarry.',
    ]);
  });

  it.each([
    '',
    "// test('click to place @click-to-place', async () => { expect(box).toBeVisible(); });",
    `const text = "test('click to place @click-to-place', () => {})";`,
    "test('click to place @click-to-place', async () => {});",
    "test.skip('click to place @click-to-place', async () => { expect(box).toBeVisible(); });",
    "test('click to place @click-to-place', async () => { await box.click(); });",
    "test('click to place @click-to-place', async () => { const text = 'expect(box).toBeVisible()'; });",
    "test('click to place @click-to-place', async () => { /* expect(box).toBeVisible(); */ });",
    "test('click to place @click-to-place', async () => { test.skip(); expect(box).toBeVisible(); });",
    "test('click to place @click-to-place', async () => { test.fixme(); expect(box).toBeVisible(); });",
  ])('rejects a missing, empty or disabled placement test: %s', (e2eSpec) => {
    expect(checkActivity(facts({ e2eSpec }))).toEqual([expect.stringContaining('click to place')]);
  });

  it.each<[string, ActivityFacts['listedSpecs'][number]]>([
    ['a disabled suite', { ...LISTED, tests: [{ expectedStatus: 'skipped' }] }],
    ['a test marked as failing', { ...LISTED, tests: [{ expectedStatus: 'failed' }] }],
    ['another activity', { ...LISTED, file: 'e2e/activities/other.spec.ts' }],
    ['a different tag', { ...LISTED, tags: ['click-to-place-extra'] }],
    ['a different line', { ...LISTED, line: 2 }],
    ['a different column', { ...LISTED, column: 2 }],
  ])('rejects a listing from %s', (_reason, listed) => {
    expect(checkActivity(facts({ listedSpecs: [listed] }))).toEqual([expect.stringContaining('@click-to-place')]);
  });

  it('accepts a placement assertion that the carried piece is no longer visible', () => {
    const e2eSpec = "test('@click-to-place', async () => { await expect(piece).not.toBeVisible(); });";
    expect(checkActivity(facts({ e2eSpec }))).toEqual([]);
  });

  it('does not borrow an assertion from a different test', () => {
    const e2eSpec = `test('@click-to-place', async () => {});\n${facts().e2eSpec}`;
    expect(checkActivity(facts({ e2eSpec }))).toEqual([expect.stringContaining('@click-to-place')]);
  });

  it('rejects a lookalike hook imported from another module', () => {
    const text = "import { useCarry } from './other.ts'; useCarry(kit, x);";
    const sources = [{ path: `${DIR}/PackItActivity.tsx`, text }];
    expect(checkActivity(facts({ sources }))).toEqual([expect.stringContaining('must move things with useCarry')]);
  });

  it('follows value imports to the shared implementation of useCarry', () => {
    const shared = {
      path: 'src/features/computer-skills/desk/Desk.tsx',
      text: "import { useCarry as move } from '../../../activityShell/carry/useCarry.ts'; const carry = move(kit, x);",
    };
    const readSource = (path: string) => (path === shared.path ? shared : null);
    const check = (text: string) =>
      checkActivity(facts({ sources: [{ path: `${DIR}/PackItActivity.tsx`, text }], readSource }));
    const statement = "import { Desk } from '../../desk/Desk.tsx';";
    expect(check(statement)).toEqual([]);
    for (const text of [
      `// ${statement}`,
      `const text = "${statement}";`,
      "import type { Desk } from '../../desk/Desk.tsx';",
    ]) {
      expect(check(text)).toEqual(['pack-it: an activity with drag in inputs must move things with useCarry.']);
    }
  });

  it('follows relative imports at any depth, once each, and skips packages and missing files', () => {
    const files: Record<string, string> = {
      'src/a/Main.tsx': "import { b } from './b.ts';\nimport { useState } from 'react';\nimport x from './gone.ts';",
      'src/a/b.ts': "import { c } from '../c/c.ts';\nimport { b2 } from './b.ts';",
      'src/c/c.ts': "export { b } from '../a/b.ts';",
    };
    const read = (at: string) => (at in files ? { path: at, text: files[at] ?? '' } : null);
    const start = [{ path: 'src/a/Main.tsx', text: files['src/a/Main.tsx'] ?? '' }];
    expect(importedSources(start, read).map((file) => file.path)).toEqual(['src/a/b.ts', 'src/c/c.ts']);
  });

  it('does not ask a click activity for useCarry or a click to place test', () => {
    const clickOnly = definition({ inputs: ['click'] });
    expect(
      checkActivity(
        facts({
          definition: clickOnly,
          sources: facts()
            .sources.slice(0, 2)
            .concat({ path: `${DIR}/PackItActivity.tsx`, text: '' }),
          e2eSpec: '',
        }),
      ),
    ).toEqual([]);
  });

  it('fails a level generator that is not pure', () => {
    let calls = 0;
    const impure = definition({
      generateLevel: () => {
        calls += 1;
        return { round: calls };
      },
    });
    expect(checkActivity(facts({ definition: impure }))).toEqual([
      'pack-it: generateLevel gave two levels for the same seed. It must be pure.',
    ]);
  });

  it('checks generateLevel at every level through past', () => {
    const seen = new Set<number>();
    const withPast = definition({
      difficulty: { 'band-3-5': { min: 1, max: 3, past: 6 } },
      generateLevel: (seed: number, level: number) => {
        seen.add(level);
        return { seed, level };
      },
    });
    expect(checkActivity(facts({ definition: withPast }))).toEqual([]);
    expect([...seen].toSorted((a, b) => a - b)).toEqual([1, 3, 4, 5, 6]);

    const brokenPast = definition({
      difficulty: { 'band-3-5': { min: 1, max: 3, past: 5 } },
      generateLevel: (seed: number, level: number) => {
        if (level === 5) throw new RangeError('not ready');
        return { seed, level };
      },
    });
    expect(() => checkActivity(facts({ definition: brokenPast }))).toThrow(/not ready/);
  });

  describe('a sequence with step files', () => {
    it('passes when the list and the files match', () => {
      expect(checkActivity(facts({ definition: sequence(['one', 'two']), stepFiles: ['two', 'one'] }))).toEqual([]);
    });

    it('fails when a step file is not in the list, so a new puzzle cannot be forgotten', () => {
      expect(checkActivity(facts({ definition: sequence(['one']), stepFiles: ['one', 'two'] }))).toEqual([
        'pack-it: step files not in steps: two. Import and list them in activity.ts.',
      ]);
    });

    it('fails when a listed step has no file', () => {
      expect(checkActivity(facts({ definition: sequence(['one', 'gone']), stepFiles: ['one'] }))).toEqual([
        'pack-it: steps with no file in ../../steps: gone.',
      ]);
    });
  });
});

describe('checkActivityLoad', () => {
  it('passes when load() dynamically imports a file with a default export', () => {
    const activityFile = {
      path: `${DIR}/activity.ts`,
      text: "export default defineActivity({ load: () => import('./PackItActivity.tsx') });",
    };
    const component = {
      path: `${DIR}/PackItActivity.tsx`,
      text: 'export default function PackItActivity() { return null; }',
    };
    expect(checkActivityLoad('pack-it', activityFile, (p) => (p === component.path ? component : null))).toEqual([]);
  });

  it('fails when load() has no dynamic import, points to a missing file, or lacks a default export', () => {
    expect(
      checkActivityLoad('pack-it', { path: `${DIR}/activity.ts`, text: 'export default {};' }, () => null),
    ).toEqual(['pack-it: activity.ts load() must dynamically import its component.']);
    const activityFile = {
      path: `${DIR}/activity.ts`,
      text: "export default defineActivity({ load: () => import('./Missing.tsx') });",
    };
    expect(checkActivityLoad('pack-it', activityFile, () => null)).toEqual([
      'pack-it: activity.ts load() target "./Missing.tsx" does not exist.',
    ]);
    const noDefault = { path: `${DIR}/Missing.tsx`, text: 'export function PackItActivity() { return null; }' };
    expect(checkActivityLoad('pack-it', activityFile, (p) => (p === noDefault.path ? noDefault : null))).toEqual([
      'pack-it: activity.ts load() target "./Missing.tsx" has no default export.',
    ]);
  });
});

describe('stepFilesMismatch', () => {
  it('reports both directions, sorted', () => {
    expect(stepFilesMismatch(['b', 'a', 'x'], ['c', 'a', 'b', 'd'])).toEqual({
      missingFromList: ['c', 'd'],
      missingFile: ['x'],
    });
  });
});

describe('findTaughtPointerHandlers', () => {
  it.each([
    ['onDoubleClick', '<div onDoubleClick={open} />'],
    ['onContextMenu', '<div onContextMenu={sort} />'],
    ['a dblclick listener', "scope.listen(el, 'dblclick', open);"],
    ['a contextmenu listener', 'el.addEventListener("contextmenu", sort);'],
  ])('finds %s outside the allowed activities', (_label, text) => {
    expect(findTaughtPointerHandlers([{ path: 'src/features/toy-desktop/Window.tsx', text }])).toEqual([
      'src/features/toy-desktop/Window.tsx',
    ]);
  });

  it('allows the activities that teach those clicks, and tests', () => {
    const text = '<div onDoubleClick={open} onContextMenu={sort} />';
    expect(
      findTaughtPointerHandlers([
        { path: 'src/features/computer-skills/activities/knock-knock/KnockKnockActivity.tsx', text },
        { path: 'src/features/computer-skills/activities/two-buttons/TwoButtonsActivity.tsx', text },
        { path: 'src/features/toy-desktop/Window.test.tsx', text },
        { path: 'src/features/toy-desktop/Window.tsx', text: '<div onClick={open} />' },
      ]),
    ).toEqual([]);
  });
});

describe('checkActivityFollows', () => {
  it('accepts valid chains within one band of each other', () => {
    expect(
      checkActivityFollows([
        { id: 'letters', bands: ['band-3-5', 'band-6-8'] },
        { id: 'words', bands: ['band-6-8'], follows: ['letters'] },
        { id: 'stories', bands: ['band-9-12'], follows: ['words'] },
        { id: 'budget', bands: ['band-13-17'], follows: ['stories'] },
      ]),
    ).toEqual([]);
  });

  it('rejects unknown ids, cycles, and links more than one band apart', () => {
    expect(
      checkActivityFollows([
        { id: 'a', bands: ['band-6-8'], follows: ['missing'] },
        { id: 'b', bands: ['band-6-8'], follows: ['c'] },
        { id: 'c', bands: ['band-6-8'], follows: ['b'] },
        { id: 'young', bands: ['band-3-5'] },
        { id: 'far', bands: ['band-9-12'], follows: ['young'] },
      ]),
    ).toEqual([
      'a: follows unknown activity "missing".',
      'far: follows "young", which is more than one band away (band-9-12 vs band-3-5).',
      'follows cycle: b -> c -> b.',
    ]);
  });
});

describe('orphanSpecs', () => {
  it('finds a spec with no activity', () => {
    expect(orphanSpecs(['pop-the-seed-pods.spec.ts', 'old-game.spec.ts'], ['pop-the-seed-pods'])).toEqual([
      'old-game.spec.ts',
    ]);
  });
});
