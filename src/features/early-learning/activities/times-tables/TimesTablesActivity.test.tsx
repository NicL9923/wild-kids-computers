// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import MakeTenActivity from '../make-ten/MakeTenActivity.tsx';
import { strings as makeTenStrings } from '../make-ten/strings.ts';
import TimesTablesActivity from '../times-tables/TimesTablesActivity.tsx';
import { strings as timesStrings } from '../times-tables/strings.ts';

afterEach(cleanup);

describe('MakeTenActivity frame label', () => {
  it('labels a five frame as Five frame and a ten frame as Ten frame', () => {
    render(
      <MakeTenActivity
        level={{
          whole: 5,
          filled: 2,
          answer: 3,
          spaces: [true, true, false, false, false],
          choices: [2, 3, 4],
          sentence: false,
        }}
        band={asLookBand('band-3-5')}
        kit={createFakeKit().kit}
      />,
    );
    expect(screen.getByRole('group', { name: t(makeTenStrings.fiveFrame) })).toBeDefined();
    cleanup();
    render(
      <MakeTenActivity
        level={{
          whole: 10,
          filled: 4,
          answer: 6,
          spaces: [true, true, true, true, false, false, false, false, false, false],
          choices: [5, 6, 7],
          sentence: false,
        }}
        band={asLookBand('band-6-8')}
        kit={createFakeKit().kit}
      />,
    );
    expect(screen.getByRole('group', { name: t(makeTenStrings.frame) })).toBeDefined();
  });
});

describe('TimesTablesActivity singular row label', () => {
  it('uses singular row of when rows is 1', () => {
    const fake = createFakeKit();
    render(
      <TimesTablesActivity
        level={{
          rows: 1,
          columns: 4,
          product: 4,
          ask: 'product',
          answer: 4,
          choices: [3, 4, 5],
          kind: 'apple',
          show: 'array',
        }}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    expect(fake.calls).toContainEqual({
      call: 'instruction',
      ids: [numberHandle(1).id, timesStrings.rowOf.id, numberHandle(4).id, timesStrings.howMany.id],
    });
    expect(screen.getByText('1 row of 4')).toBeDefined();
  });
});
