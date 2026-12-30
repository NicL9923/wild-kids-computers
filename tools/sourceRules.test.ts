import { describe, expect, it } from 'vitest';
import {
  findCoreImportEscapes,
  findDirectStringReads,
  findHoverSpeech,
  findJsxAttributeLiterals,
  findRawHeadings,
  findRouteLiterals,
  findUnexplainedOxlintDisables,
  findUnimportedSheets,
  findUnknownProperties,
  findViewportHeights,
  importSpecifiers,
  isRouteOwner,
  readSourceTree,
} from './sourceRules.ts';

describe('importSpecifiers', () => {
  it('reads static, re-export, export-all, side-effect, type, and dynamic imports, ignoring comments', () => {
    const text = [
      "// import commented from './ignored.ts';",
      "/* export { alsoIgnored } from './ignored2.ts'; */",
      "import a from './a.ts';",
      "import type { B } from '../b.ts';",
      "export { c } from './c.ts';",
      "export * from './all.ts';",
      "import './d.css';",
      "const e = await import('./e.ts');",
      'const f = await import(`./f.ts`);',
      'import {\n  g,\n  h,\n} from "./gh.ts";',
    ].join('\n');
    expect(importSpecifiers(text)).toEqual([
      './a.ts',
      '../b.ts',
      './c.ts',
      './all.ts',
      './d.css',
      './e.ts',
      './f.ts',
      './gh.ts',
    ]);
  });
});

describe('findCoreImportEscapes', () => {
  it('allows imports that stay inside src/core and package imports', () => {
    const file = {
      path: 'src/core/paint/tools/brush/index.ts',
      text: "import { a } from '../../engine.ts';\nimport { z } from 'zod';",
    };
    expect(findCoreImportEscapes([file])).toEqual([]);
  });

  it('reports a relative import that leaves src/core', () => {
    const file = { path: 'src/core/paint/engine.ts', text: "import { x } from '../../app/router.ts';" };
    expect(findCoreImportEscapes([file])).toEqual([
      { path: file.path, detail: 'import "../../app/router.ts" resolves to src/app/router.ts' },
    ]);
  });

  it('reports a dynamic import that leaves src/core', () => {
    const file = { path: 'src/core/bands.ts', text: "await import('../features/x.ts');" };
    expect(findCoreImportEscapes([file]).map((f) => f.detail)).toEqual([
      'import "../features/x.ts" resolves to src/features/x.ts',
    ]);
  });

  it('reports re-exports and export-all statements that leave src/core', () => {
    const file = {
      path: 'src/core/bands.ts',
      text: "export { x } from '../app/x.ts';\nexport * from '../features/y.ts';",
    };
    expect(findCoreImportEscapes([file]).map((f) => f.detail)).toEqual([
      'import "../app/x.ts" resolves to src/app/x.ts',
      'import "../features/y.ts" resolves to src/features/y.ts',
    ]);
  });

  it('ignores commented-out imports that would leave src/core', () => {
    const file = {
      path: 'src/core/bands.ts',
      text: "// import x from '../app/x.ts';\n/* await import('../features/y.ts'); */",
    };
    expect(findCoreImportEscapes([file])).toEqual([]);
  });

  it('reports a root-absolute import', () => {
    const file = { path: 'src/core/bands.ts', text: "import x from '/src/app/x.ts';" };
    expect(findCoreImportEscapes([file]).map((f) => f.detail)).toEqual(['root-absolute import "/src/app/x.ts"']);
  });

  it('ignores files outside src/core', () => {
    const file = { path: 'src/app/router.ts', text: "import x from '../../electron/main/index.ts';" };
    expect(findCoreImportEscapes([file])).toEqual([]);
  });
});

describe('findJsxAttributeLiterals', () => {
  it.each([
    ['aria-label in quotes', '<button aria-label="Close" />', ['aria-label']],
    ['alt in braces', "<img alt={'A fox'} />", ['alt']],
    ['title in a template', '<div title={`Hello`} />', ['title']],
    ['placeholder', "<input placeholder='Name' />", ['placeholder']],
    ['ternary string literals', "<button aria-label={ok ? 'Yes' : 'No'} />", ['aria-label', 'aria-label']],
    ['multiline template literal', '<div title={`Hello\nworld`} />', ['title']],
    ['ternary inside template expression', '<div aria-label={`${ok ? "Yes" : "No"}`} />', ['aria-label', 'aria-label']],
  ])('reports %s', (_label, text, attributes) => {
    const findings = findJsxAttributeLiterals([{ path: 'src/app/X.tsx', text }]);
    expect(findings.map((f) => f.detail.split(' ')[0])).toEqual(attributes);
  });

  it.each([
    ['a className string', '<div className="grid" />'],
    ['a handle', '<button aria-label={t(strings.close)} />'],
    ['a computed string key inside t()', '<section aria-label={t(effectNames[`group-${group}`])} />'],
    ['a comparison test inside t()', "<Dialog title={t(editing.kind === 'add' ? strings.add : strings.edit)} />"],
    ['an empty alt for a decorative image', '<img alt="" />'],
    ['a whitespace-only template literal', '<div title={`  \n  `} />'],
    ['a data attribute', '<div data-title="x" />'],
  ])('allows %s', (_label, text) => {
    expect(findJsxAttributeLiterals([{ path: 'src/app/X.tsx', text }])).toEqual([]);
  });

  it('skips test files', () => {
    expect(findJsxAttributeLiterals([{ path: 'src/app/X.test.tsx', text: '<b title="x" />' }])).toEqual([]);
  });
});

describe('findRouteLiterals', () => {
  const owner = {
    path: 'src/features/paint-studio/paths.ts',
    text: "export const PAINT_STUDIO_PATH = '/paint';\nexport const PAINT_GALLERY_PATH = '/paint/gallery';",
  };

  it.each([
    ['a plain path', "navigate({ to: '/paint' });"],
    ['a deeper path', "const to = '/paint/gallery';"],
    ['a hash route in an end-to-end test', "await openRoute(page, '#/paint');"],
    ['a template', 'const to = `/paint?picture=${id}`;'],
  ])('reports %s outside the owner', (_label, text) => {
    const findings = findRouteLiterals([owner, { path: 'e2e/paint/x.ts', text }]);
    expect(findings.map((f) => f.path)).toEqual(['e2e/paint/x.ts']);
  });

  it.each([
    ['a path no owner declares', "const icon = '/painted';"],
    ['a comment', "// Opens '/paint' from the map"],
    ['a block comment', '/** `/paint/gallery` lists pictures */'],
    ['an asset path', "import x from '../paint/a.svg';"],
  ])('allows %s', (_label, text) => {
    expect(findRouteLiterals([owner, { path: 'src/features/x.ts', text }])).toEqual([]);
  });

  it('skips the owner itself and unit tests', () => {
    const unitTest = { path: 'src/app/paths.test.ts', text: "expect(x).toBe('/paint');" };
    expect(findRouteLiterals([owner, unitTest])).toEqual([]);
  });

  it('auto-discovers any src/**/paths.ts route owner including field-guide', () => {
    const guideOwner = {
      path: 'src/features/field-guide/paths.ts',
      text: "export const GUIDE_PATH = '/guide';",
    };
    const findings = findRouteLiterals([guideOwner, { path: 'src/app/Home.tsx', text: "go('/guide');" }]);
    expect(findings.map((f) => f.path)).toEqual(['src/app/Home.tsx']);
  });
});

const hoverSpeechIn = (text: string) => findHoverSpeech([{ path: 'src/features/x/X.tsx', text }]);

describe('findHoverSpeech', () => {
  it.each([
    ['an inline call', '<b onPointerEnter={() => void kit.speak(name)} />'],
    ['a sequence on focus', '<b onFocus={() => void audio.speakSequence(names)} />'],
    ['a handler declared elsewhere in the file', 'const say = () => void kit.speak(a);\n<b onPointerEnter={say} />;'],
    ['a handler made by a hook', 'const say = useCallback(() => speak(a), []);\n<b onPointerOver={say} />;'],
    ['a handler that calls another', 'function say() { audio.speak(a); }\n<b onPointerEnter={() => say()} />;'],
    ['a spread of handlers', 'const say = () => kit.speak(a);\nconst props = { onPointerEnter: say };'],
    ['a method in a handler object', 'const props = { onFocus(event) { speak(event); } };'],
    ['a conditional handler', '<b onPointerEnter={on ? () => void kit.speak(a) : undefined} />'],
  ])('reports %s', (_label, text) => {
    expect(hoverSpeechIn(text).map((finding) => finding.path)).toEqual(['src/features/x/X.tsx']);
  });

  it.each([
    ['a label', '<b onPointerEnter={() => void kit.speakLabel(name)} />'],
    ['speech on a click', 'const say = () => void kit.speak(a);\n<b onClick={say} />;'],
    ['a handler with no speech', '<b onFocus={() => setActive(cell)} />'],
    [
      'a member that shares a name with a speaking function',
      'const say = () => speak(a);\n<b onFocus={() => log.say()} />;',
    ],
  ])('allows %s', (_label, text) => {
    expect(hoverSpeechIn(text)).toEqual([]);
  });
});

const viewportHeights = (path: string, text: string) => findViewportHeights([{ path, text }]).length;

const rawHeadings = (path: string, text: string) => findRawHeadings([{ path, text }]).length;

describe('findRawHeadings', () => {
  it('flags a plain level 1 heading', () => {
    expect(rawHeadings('src/x/X.tsx', "<h1 className='a'>x</h1>;")).toBe(1);
    expect(rawHeadings('src/x/X.tsx', '<h1>x</h1>;')).toBe(1);
  });

  it('allows the screen heading, other levels, comments, tests, and the component itself', () => {
    expect(rawHeadings('src/x/X.tsx', '<ScreenHeading>x</ScreenHeading>; <h2>y</h2>; // not <h1>')).toBe(0);
    expect(rawHeadings('src/x/X.test.tsx', '<h1>x</h1>;')).toBe(0);
    expect(rawHeadings('src/components/ui/ScreenHeading.tsx', '<h1 {...props} />;')).toBe(0);
  });
});

describe('findViewportHeights', () => {
  it.each(['100dvh', '100vh', '100svh', 'calc(100lvh - 4px)'])('flags a height of %s', (height) => {
    expect(viewportHeights('src/features/x/x.css', `.x { height: ${height}; }`)).toBe(1);
  });

  it('allows the screen height token, other viewport units, comments, and the file that defines it', () => {
    expect(viewportHeights('src/features/x/x.css', '.x { height: var(--wk-screen-height); max-width: 100vw; }')).toBe(
      0,
    );
    expect(viewportHeights('src/features/x/x.css', '/* not 100dvh */ .x { max-height: 90vh; }')).toBe(0);
    expect(viewportHeights('src/styles/tokens.css', ':root { --wk-screen-height: calc(100dvh - 0px); }')).toBe(0);
  });
});

const look = (text: string) => ({ path: 'src/features/x/look.css', text });

describe('findUnknownProperties', () => {
  it('reports a property nothing sets, even beside one that is set', () => {
    const tokens = { path: 'src/styles/tokens.css', text: ':root { --wk-space-unit: 4px; }' };
    expect(
      findUnknownProperties([tokens, look('.x { padding: var(--wk-space-unit) var(--wk-space-tight); }')]),
    ).toEqual([{ path: 'src/features/x/look.css', detail: '--wk-space-tight is not set anywhere' }]);
  });

  it('allows a property a component sets, a fallback, and a comment', () => {
    const row = { path: 'src/features/x/Row.tsx', text: "export const style = { '--row-turn': '4deg' };" };
    const sheet = look('/* var(--gone) */ .x { rotate: var(--row-turn); gap: var(--row-gap, 4px); }');
    expect(findUnknownProperties([row, sheet])).toEqual([]);
  });
});

const component = (text: string) => ({ path: 'src/features/x/activities/a/A.tsx', text });

describe('findUnimportedSheets', () => {
  const activity = {
    path: 'src/features/x/activities/a/activity.ts',
    text: "export default { load: () => import('./A.tsx') };",
  };
  const sheet = { path: 'src/features/x/shared/look.css', text: '@layer components {\n  .look-card { gap: 1px; }\n}' };
  const uses = 'export default () => <div className="look-card" />;';

  it('reports a class whose sheet the activity never imports', () => {
    expect(findUnimportedSheets([activity, sheet, component(uses)])).toEqual([
      {
        path: 'src/features/x/activities/a/A.tsx',
        detail: '.look-card is styled by src/features/x/shared/look.css, which is not imported',
      },
    ]);
  });

  it('accepts a sheet imported by the component or by something it imports', () => {
    const direct = component(`import '../../shared/look.css';\n${uses}`);
    expect(findUnimportedSheets([activity, sheet, direct])).toEqual([]);
    const row = { path: 'src/features/x/shared/Row.tsx', text: "import './look.css';\nexport const Row = () => null;" };
    const through = component(`import { Row } from '../../shared/Row.tsx';\n${uses}`);
    expect(findUnimportedSheets([activity, sheet, row, through])).toEqual([]);
  });

  it('reads classes in templates and conditions, and leaves unstyled names alone', () => {
    const mixed = component("export default ({ on }) => <div className={on ? `look-card ${on}` : 'plain'} />;");
    expect(findUnimportedSheets([activity, sheet, mixed])).toHaveLength(1);
  });
});

describe('findUnexplainedOxlintDisables', () => {
  it.each([
    ['a line comment with a reason', '// oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in page'],
    ['a block comment with a reason', '/* oxlint-disable no-restricted-properties -- reference math */'],
    [
      'a JSX block comment with a reason',
      'const el = <div>{/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- custom widget */}<span /></div>;',
    ],
    [
      'a disable-line comment with a reason',
      'const x = 1; // oxlint-disable-line typescript/no-explicit-any -- fixture',
    ],
    ['a directive inside a string literal', 'const rule = "// oxlint-disable-next-line some/rule";'],
    ['a directive inside a template literal', 'const rule = `/* oxlint-disable some/rule */`;'],
    ['prose mentioning oxlint-disable', '// See oxlint-disable directives in this file.'],
    ['a multiline block comment with a reason', '/* oxlint-disable rule/a\n   -- explains why */'],
  ])('allows %s', (_label, text) => {
    expect(findUnexplainedOxlintDisables([{ path: 'src/a.tsx', text }])).toEqual([]);
  });

  it.each([
    ['a line comment without a reason', '// oxlint-disable-next-line unicorn/consistent-function-scoping'],
    ['a block comment without a reason', '/* oxlint-disable no-restricted-properties */'],
    [
      'a JSX block comment without a reason',
      'const el = <div>{/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}<span /></div>;',
    ],
    ['a disable-line comment without a reason', 'const x = 1; // oxlint-disable-line typescript/no-explicit-any'],
    ['a trailing double dash with no text', '// oxlint-disable-next-line some/rule --   '],
    ['a bare double dash with no reason', '/* oxlint-disable some/rule -- */'],
    ['a bare directive', '// oxlint-disable'],
    ['an eslint-disable directive without a reason', '// eslint-disable-next-line no-debugger'],
    ['a double dash attached to the rule name', '// oxlint-disable-next-line some/rule--reason'],
  ])('reports %s', (_label, text) => {
    expect(findUnexplainedOxlintDisables([{ path: 'src/a.tsx', text }])).toHaveLength(1);
  });
});

describe('the source tree', () => {
  const files = readSourceTree(process.cwd(), 'src');

  it('keeps src/core imports inside src/core', () => {
    expect(findCoreImportEscapes(files)).toEqual([]);
  });

  it('names what is hovered without cutting off other speech', () => {
    expect(findHoverSpeech(files)).toEqual([]);
  });

  it('sizes screens so they leave room for captions', () => {
    const styles = readSourceTree(process.cwd(), 'src', /\.css$/);
    expect(styles.length).toBeGreaterThan(0);
    expect(findViewportHeights(styles)).toEqual([]);
  });

  it('has every activity import the sheets that style it', () => {
    const tree = readSourceTree(process.cwd(), 'src', /\.(ts|tsx|css)$/);
    expect(findUnimportedSheets(tree)).toEqual([]);
  });

  it('reads only custom properties that are set', () => {
    const tree = readSourceTree(process.cwd(), 'src', /\.(ts|tsx|css)$/);
    expect(findUnknownProperties(tree)).toEqual([]);
  });

  it('gives every screen a heading that takes focus', () => {
    expect(findRawHeadings(files)).toEqual([]);
  });

  it('has no user-facing JSX attribute literals', () => {
    expect(findJsxAttributeLiterals(files)).toEqual([]);
  });

  it('reads string handles only through t(), tIn(), resolveSpoken(), or englishText()', () => {
    expect(findDirectStringReads(files)).toEqual([]);
  });

  it('explains every oxlint-disable directive with an inline -- reason', () => {
    const all = [
      ...files,
      ...readSourceTree(process.cwd(), 'electron'),
      ...readSourceTree(process.cwd(), 'tools'),
      ...readSourceTree(process.cwd(), 'e2e'),
    ];
    expect(findUnexplainedOxlintDisables(all)).toEqual([]);
  });

  it('keeps every route literal in its owner', () => {
    const tree = [...files, ...readSourceTree(process.cwd(), 'e2e')];
    const owners = tree.filter((file) => isRouteOwner(file.path)).map((file) => file.path);
    expect(owners).toEqual(
      expect.arrayContaining([
        'src/app/paths.ts',
        'src/activityShell/paths.ts',
        'src/features/paint-studio/paths.ts',
        'src/features/field-guide/paths.ts',
      ]),
    );
    expect(findRouteLiterals(tree)).toEqual([]);
  });
});
