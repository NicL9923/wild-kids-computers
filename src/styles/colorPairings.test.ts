import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANDS, DEFAULT_BAND, type Band } from '../core/bands.ts';
import { COLOR_PAIRINGS } from './colorPairings.ts';
import { contrastRatio, MINIMUM_CONTRAST, relativeLuminance } from './contrast.ts';

// Read from disk. Vitest turns a CSS ?raw import into an empty string unless CSS processing is on.
const tokensCss = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '');

/** Every color token declaration in tokens.css, with the selectors of the rule that makes it. */
const declarations = [...tokensCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectorList = '', body = '']) => {
  const selectors = selectorList.split(',').map((part) => part.trim());
  return [...body.matchAll(/(--wk-(?:color|profile)-[\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => ({
    selectors,
    name,
    value: value.trim(),
  }));
});

/** What a band's screens see: the root values, with the band's own rules over them. */
function colorTokens(band: Band): Map<string, string[]> {
  const tokens = new Map<string, string[]>();
  for (const { selectors, name, value } of declarations) {
    const applies = selectors.includes(`[data-band='${band}']`) || (selectors.length === 1 && selectors[0] === ':root');
    // The youngest band shares its rule with :root, so it applies before any profile loads.
    if (applies) tokens.set(name, [...(tokens.get(name) ?? []), value]);
  }
  return tokens;
}

const byBand = new Map(BANDS.map((band) => [band, colorTokens(band)]));
const tokens = colorTokens(DEFAULT_BAND);

function valueOf(band: Band, name: string): string {
  const values = byBand.get(band)?.get(name);
  if (values === undefined) throw new Error(`${name} is not declared for ${band} in tokens.css`);
  return values[0] ?? '';
}

describe('color tokens', () => {
  it('declares each color once per band, as hex, so contrast can be checked and no color changes unseen', () => {
    const problems = BANDS.flatMap((band) =>
      [...(byBand.get(band) ?? [])]
        .filter(([name]) => name !== '--wk-color-scrim')
        .filter(([, values]) => values.length !== 1 || !/^#[0-9a-f]{6}$/i.test(values[0] ?? ''))
        .map(([name, values]) => `${band} ${name}: ${values.join(' | ')}`),
    );
    expect(problems).toEqual([]);
  });

  it('gives every band the same color tokens', () => {
    const names = BANDS.map((band) => [...(byBand.get(band)?.keys() ?? [])].toSorted());
    for (const other of names.slice(1)) expect(other).toEqual(names[0]);
  });

  it('declares no color outside :root and the band rules, where no test would see it', () => {
    const known = new Set([':root', ...BANDS.map((band) => `[data-band='${band}']`)]);
    expect(declarations.filter((d) => !d.selectors.every((selector) => known.has(selector)))).toEqual([]);
  });

  it.each(COLOR_PAIRINGS)(
    '$foreground on $background meets WCAG 2.2 AA for $use ($where)',
    ({ foreground, background, use }) => {
      for (const band of BANDS) {
        const ratio = contrastRatio(valueOf(band, foreground), valueOf(band, background));
        expect(ratio, band).toBeGreaterThanOrEqual(MINIMUM_CONTRAST[use]);
      }
    },
  );

  it('pairs every text, on-color, border, focus, and profile mark token with a background', () => {
    const foregrounds = new Set(COLOR_PAIRINGS.map((p) => p.foreground));
    const mustBePaired = [...tokens.keys()].filter((name) =>
      /^--wk-color-(text|on-|border$|focus$)|^--wk-profile-[\w]+-mark$/.test(name),
    );
    expect(mustBePaired.filter((name) => !foregrounds.has(name))).toEqual([]);
    expect(mustBePaired.length).toBeGreaterThan(10);
  });

  it('pairs every profile color with a mark', () => {
    const backgrounds = new Set(COLOR_PAIRINGS.map((p) => p.background));
    const profileColors = [...tokens.keys()].filter(
      (name) => /^--wk-profile-[\w]+$/.test(name) && !name.endsWith('-mark'),
    );
    expect(profileColors.filter((name) => !backgrounds.has(name))).toEqual([]);
    expect(profileColors).toHaveLength(8);
  });
});

/** Every style rule of every stylesheet of the app, innermost blocks only. */
const styleRules = readdirSync(new URL('../', import.meta.url), { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.css'))
  .flatMap((file) => {
    const css = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '');
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({
      where: `${file.replaceAll('\\', '/')}: ${selector.trim().replaceAll(/\s+/g, ' ')}`,
      body,
    }));
  });

/** Fills that carry no text or icon: lines, tracks, and raised edges drawn with a background. */
const FILLS_WITHOUT_INK = new Set([
  '--wk-color-border',
  '--wk-color-divider',
  '--wk-color-scrim',
  '--wk-color-primary-base',
  '--wk-color-secondary-base',
  // Solid shapes in the ink color: dots, the dark of an open doorway, a text caret.
  '--wk-color-text',
  '--wk-color-focus',
]);

describe('fills', () => {
  it('gives every color a stylesheet fills with a readable ink, listed in COLOR_PAIRINGS', () => {
    const inked = new Set(COLOR_PAIRINGS.filter((p) => p.use === 'text').map((p) => p.background));
    const fills = new Set(
      styleRules.flatMap(({ body }) =>
        [
          ...body.matchAll(
            /(?:^|[;\s])(?:background(?:-color)?|--wk-button-fill(?:-hover)?):\s*var\((--wk-color-[\w-]+)\)/g,
          ),
        ].map((match) => match[1] ?? ''),
      ),
    );
    expect(fills.size).toBeGreaterThan(6);
    expect([...fills].filter((fill) => !inked.has(fill) && !FILLS_WITHOUT_INK.has(fill))).toEqual([]);
  });

  // A pressed primary button once took the pale selected fill and kept its white ink: 1.2 to 1.
  it('sets the ink and the hover fill wherever a rule sets a button fill, readable in every band', () => {
    const rules = styleRules.filter(({ body }) => /--wk-button-(?:fill|fill-hover|ink):/.test(body));
    expect(rules.length).toBeGreaterThanOrEqual(4);
    const problems = rules.flatMap(({ where, body }) => {
      const token = (property: string) =>
        new RegExp(`--wk-button-${property}:\\s*var\\((--wk-color-[\\w-]+)\\)`).exec(body)?.[1];
      const ink = token('ink');
      const fills = [token('fill'), token('fill-hover')];
      if (ink === undefined || fills.includes(undefined))
        return [`${where} must set fill, fill-hover, and ink together`];
      return fills.flatMap((fill = '') =>
        BANDS.filter((band) => contrastRatio(valueOf(band, ink), valueOf(band, fill)) < MINIMUM_CONTRAST.text).map(
          (band) => `${where}: ${ink} on ${fill} in ${band}`,
        ),
      );
    });
    expect(problems).toEqual([]);
  });
});

describe('contrastRatio', () => {
  it.each([
    { a: '#000000', b: '#ffffff', ratio: 21 },
    { a: '#ffffff', b: '#000000', ratio: 21 },
    { a: '#777777', b: '#ffffff', ratio: 4.48 },
    { a: '#2c5fae', b: '#2c5fae', ratio: 1 },
  ])('gives $ratio for $a on $b', ({ a, b, ratio }) => {
    expect(contrastRatio(a, b)).toBeCloseTo(ratio, 2);
  });

  it('uses the linear segment of the sRGB curve for very dark channels', () => {
    // 0x0a / 255 = 0.0392, under the 0.04045 knee, so it divides by 12.92.
    expect(relativeLuminance('#0a0a0a')).toBeCloseTo(0.0392 / 12.92, 5);
  });

  it.each(['#fff', 'red', 'rgb(0 0 0)', '#12345g', ''])('rejects %j, which is not a six-digit hex color', (value) => {
    expect(() => relativeLuminance(value)).toThrow(/Not a six-digit hex color/);
  });
});

describe('the replay picture', () => {
  // It sits on a primary button. A blue bubble there had only its outline to show it, at 2.2 to 1.
  it('stands out on its primary button, and its arrow stands out on the bubble, in every band', () => {
    const svg = readFileSync(new URL('../../assets/art/interface/replay.svg', import.meta.url), 'utf8');
    const bubble = /<path[^>]*\sfill="(#[0-9a-f]{6})"/i.exec(svg)?.[1] ?? '';
    const arrows = [...svg.matchAll(/<path[^>]*fill="none"[^>]*stroke="(#[0-9a-f]{6})"/gi)].map((m) => m[1] ?? '');
    expect(arrows.length).toBeGreaterThan(0);
    for (const band of BANDS) {
      expect(contrastRatio(bubble, valueOf(band, '--wk-color-primary')), band).toBeGreaterThanOrEqual(3);
    }
    for (const arrow of arrows) expect(contrastRatio(arrow, bubble)).toBeGreaterThanOrEqual(3);
  });
});
