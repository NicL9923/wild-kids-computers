// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { SessionProvider } from '../../../../app/session/SessionProvider.tsx';
import { createSessionStore } from '../../../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../../../app/session/testing/fakeBridge.ts';
import { asLookBand, type Band } from '../../../../core/bands.ts';
import { drawRound, questionOf } from '../../../../core/activityKit/roundDraw.ts';
import { documentNames } from '../../../../core/platform/names.ts';
import { appDocument, MAX_PROFILE_NAME_LENGTH, profilesDocument } from '../../../../core/storage/schemas.ts';
import { resetBoardLayout } from '../../shared/boardLayout.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { US_LAYOUT } from '../../shared/layouts.ts';
import { screenKeysType } from '../../shared/ScreenKeyboard.tsx';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import activity from './activity.ts';
import { generateLevel, type NameLevel } from './level.ts';
import { strings } from './strings.ts';
import TypeYourNameActivity from './TypeYourNameActivity.tsx';

beforeEach(() => {
  resetInputKind();
  resetBoardLayout();
});

afterEach(cleanup);

const REAL_NAMES: readonly string[] = [
  "O'Neil",
  'O’Neil',
  'Søren',
  'Zoë',
  'Zoe\u0308',
  '李',
  'José',
  'Nuñez',
  'Mary-Jane',
  'Đặng',
  'A!',
  'Fox 🦊',
  'أحمد',
  'Alexandra Williams',
  'W'.repeat(MAX_PROFILE_NAME_LENGTH),
];

async function renderWithProfile(name: string | undefined, band: Band, difficulty = 1, seed = 18) {
  const profile = {
    id: 'kid',
    avatarId: 'fox',
    colorId: 'sky',
    band,
    ...(name === undefined ? {} : { name }),
  };
  const fakeBridge = createFakeBridge({
    documents: {
      [documentNames.app]: JSON.stringify(appDocument.defaults()),
      [documentNames.profiles]: JSON.stringify({ ...profilesDocument.defaults(), profiles: [profile] }),
    },
  });
  const store = createSessionStore({ bridge: fakeBridge.bridge });
  await store.start();
  store.chooseProfile('kid');
  await waitFor(() => expect(store.getSnapshot().activeProfile?.id).toBe('kid'));

  const level: NameLevel = generateLevel(seed, difficulty, band);
  const fake = createFakeKit();
  const view = render(
    <SessionProvider store={store}>
      <TypeYourNameActivity level={level} band={asLookBand(band)} kit={fake.kit} round={0} />
    </SessionProvider>,
  );
  const stage = () => {
    const found = view.container.querySelector<HTMLElement>('.tyn-stage');
    if (found === null) throw new Error('Missing stage');
    return found;
  };
  const key = (code: string) => view.container.querySelector<HTMLButtonElement>(`button[data-key="${code}"]`);
  const calls = (kind: 'correct' | 'wrong' | 'round-complete' | 'instruction') =>
    fake.calls.filter((call) => call.call === kind);
  return { store, level, fake, view, stage, key, calls };
}

function tapKey(button: HTMLButtonElement): void {
  fireEvent.pointerDown(button, { pointerId: 1, pointerType: 'touch' });
  fireEvent.pointerUp(button, { pointerId: 1, pointerType: 'touch' });
}

describe('TypeYourNameActivity real names', () => {
  it.each(REAL_NAMES.flatMap((name) => (['band-3-5', 'band-6-8'] as const).map((band) => ({ name, band }))))(
    'completes "$name" ($band) on touch by tapping offered keys, or uses the sample with its prompt, without changing the saved name',
    async ({ name, band }) => {
      pointerIsCoarse();
      const shown = await renderWithProfile(name, band);
      const displayed = shown.stage().dataset.name ?? '';
      const instructions = shown.calls('instruction');
      const firstPrompt = instructions[0] && 'ids' in instructions[0] ? instructions[0].ids[0] : undefined;

      const usingSample = displayed === shown.level.sampleName;
      expect(displayed).toBe(usingSample ? shown.level.sampleName : name.trim().normalize('NFC'));
      expect(firstPrompt).toBe(usingSample ? strings.sampleInstruction.id : strings.instruction.id);

      const keyboardSet = shown.view.container.querySelector('.screen-keys')?.getAttribute('data-set');
      expect(keyboardSet === 'typing' || keyboardSet === 'full').toBe(true);
      const keySet = keyboardSet === 'full' ? 'full' : 'typing';

      const slotCount = shown.view.container.querySelectorAll('.tyn-slot').length;
      for (let step = 0; step < slotCount; step += 1) {
        const nextSlot = shown.view.container.querySelector<HTMLElement>('.tyn-slot[data-state="next"]');
        const slotText = nextSlot?.dataset.space === 'true' ? ' ' : (nextSlot?.textContent ?? '');
        const normalized = slotText
          .replace(/[\u2018\u2019\u02BC]/g, "'")
          .replace(/[\u2010-\u2015\u2212]/g, '-')
          .replaceAll('ø', 'o')
          .replaceAll('Ø', 'O')
          .replaceAll('đ', 'd')
          .replaceAll('Đ', 'D')
          .normalize('NFD')
          .replaceAll(/\p{Diacritic}/gu, '');
        const wantChar = band === 'band-3-5' ? normalized.toLowerCase() : normalized;
        expect(screenKeysType(keySet, wantChar), `slot "${slotText}" in "${displayed}"`).toBe(true);
        const place = US_LAYOUT.placeOf(wantChar);
        if (place === null) throw new Error(`No US key for "${wantChar}"`);
        if (place.shift) {
          const shift = shown.key('ShiftLeft');
          if (shift === null) throw new Error('Missing ShiftLeft');
          tapKey(shift);
        }
        const target = shown.key(place.code);
        if (target === null) throw new Error(`Missing key ${place.code} for "${slotText}" in "${displayed}"`);
        tapKey(target);
      }

      expect(shown.stage().dataset.done).toBe('true');
      expect(shown.calls('wrong')).toHaveLength(0);
      expect(shown.calls('correct')).toHaveLength(1);
      // Saved profile name is never altered.
      expect(shown.store.getSnapshot().activeProfile?.name).toBe(name);
    },
  );

  it('completes O’Neil, Søren, Zoë (NFD), Đặng, Mary-Jane, and A! on a hardware keyboard without altering the saved name', async () => {
    for (const name of ["O'Neil", 'O’Neil', 'Søren', 'Zoe\u0308', 'Đặng', 'Mary-Jane', 'A!']) {
      const shown = await renderWithProfile(name, 'band-6-8');
      expect(shown.stage().dataset.name).toBe(name.trim().normalize('NFC'));
      const slotCount = shown.view.container.querySelectorAll('.tyn-slot').length;
      const typedMap: Record<string, string> = {
        '’': "'",
        ø: 'o',
        Đ: 'D',
        ặ: 'a',
        ë: 'e',
      };
      for (let step = 0; step < slotCount; step += 1) {
        const nextSlot = shown.view.container.querySelector<HTMLElement>('.tyn-slot[data-state="next"]');
        const ch = nextSlot?.dataset.space === 'true' ? ' ' : (nextSlot?.textContent ?? '');
        const key = typedMap[ch] ?? ch;
        const place = US_LAYOUT.placeOf(key);
        if (place === null) throw new Error(`No US place for "${key}"`);
        act(() => {
          fireEvent.keyDown(window, { key, code: place.code, shiftKey: place.shift });
        });
      }
      expect(shown.stage().dataset.done, name).toBe('true');
      expect(shown.calls('wrong'), name).toHaveLength(0);
      expect(shown.store.getSnapshot().activeProfile?.name).toBe(name);
      cleanup();
    }
  });
});

describe('type-your-name questionKey', () => {
  it('does not repeat Panda on seed 18 across consecutive rounds', () => {
    expect(activity.kind).toBe('rounds');
    if (activity.kind !== 'rounds') return;
    const roundActivity = activity;
    const asked: string[] = [];
    for (let round = 0; round < roundActivity.roundsPerSession; round += 1) {
      const drawn = drawRound({
        sessionSeed: 18,
        round,
        generate: (seed) => generateLevel(seed, 1, 'band-3-5'),
        keyOf: (level) => questionOf(roundActivity, level),
        asked,
      });
      expect(asked).not.toContain(drawn.level.sampleName);
      asked.push(drawn.level.sampleName);
    }
  });
});
