// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { AudioLogEntry } from '../../audio/audioEngine.ts';
import { documentNames } from '../../core/platform/names.ts';
import { clearLocaleOverlay, englishText, setActiveLocale } from '../../core/strings/defineStrings.ts';
import { appDocument, profilesDocument, progressDocument, settingsDocument } from '../../core/storage/schemas.ts';
import { voiceClipName, voiceProfileFor } from '../../core/strings/voice.ts';
import { strings as activityShellStrings } from '../../activityShell/strings.ts';
import { strings as closingStrings } from '../closing/strings.ts';
import { strings as feedbackStrings } from '../../core/strings/shared/feedback.ts';
import { strings as wakeStrings } from '../../features/computer-skills/activities/wake-the-meadow/strings.ts';
import { strings as csFinishStrings } from '../../features/computer-skills/finish/strings.ts';
import { strings as guideStrings } from '../../features/field-guide/strings.ts';
import { FinishScreen } from '../../activityShell/FinishScreen.tsx';
import wakeTheMeadow from '../../features/computer-skills/activities/wake-the-meadow/activity.ts';
import { LocaleProvider } from './LocaleProvider.tsx';
import { IN_ENGLISH_SPOKEN_ES } from './spanishMarks.ts';
import { json, renderShell } from '../testing/shellHarness.tsx';

afterEach(() => {
  cleanup();
  setActiveLocale('en');
  clearLocaleOverlay('es');
  document.documentElement.lang = 'en';
});

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
const OWL = { id: 'owl-kid', avatarId: 'owl', colorId: 'fern', band: 'band-6-8' } as const;
const BEAR = { id: 'bear-kid', avatarId: 'bear', colorId: 'berry', band: 'band-9-12' } as const;

const spanishReady = (
  overrides: {
    profile?: typeof FOX | typeof OWL | typeof BEAR;
    captions?: boolean;
    recent?: readonly string[];
  } = {},
) => {
  const profile = overrides.profile ?? FOX;
  return {
    app: json({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: profile.id, language: 'es' }),
    profiles: json({ ...profilesDocument.defaults(), profiles: [profile] }),
    [documentNames.settings(profile.id)]: json({
      ...settingsDocument.defaults(),
      captions: overrides.captions ?? false,
    }),
    ...(overrides.recent !== undefined
      ? {
          [documentNames.progress(profile.id)]: json({
            ...progressDocument.defaults(),
            activities: Object.fromEntries(
              overrides.recent.map((id) => [
                id,
                {
                  difficulty: 1,
                  recentRounds: [],
                  daysPracticed: ['2026-11-14'],
                },
              ]),
            ),
          }),
        }
      : {}),
  };
};

const englishReady = () => ({
  app: json({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: 'fox-kid', language: 'en' }),
  profiles: json({ ...profilesDocument.defaults(), profiles: [FOX] }),
});

/** Presses Replay and returns the voice clips it asked for, in order. */
async function replayedClips(audio: { readonly testLog?: readonly AudioLogEntry[] | undefined }, count: number) {
  const start = audio.testLog?.length ?? 0;
  fireEvent.click(screen.getByRole('button', { name: 'Escuchar otra vez' }));
  const voice = () =>
    (audio.testLog ?? [])
      .slice(start)
      .filter((entry) => entry.kind === 'voice')
      .map((entry) => ({ clip: entry.clip, found: entry.found }));
  await waitFor(() => {
    expect(voice()).toHaveLength(count);
  });
  return voice();
}

describe('LocaleProvider and English-only place scoping', () => {
  it('shows Spanish home map with "En inglés" marks on untranslated places and English inside them', async () => {
    await renderShell('/home', { documents: spanishReady() });

    const nav = await screen.findByRole('navigation', { name: 'El prado' });
    expect(document.documentElement.lang).toBe('es-419');

    // Computer skills and Toy computer are translated in band-3-5, so they have no "En inglés" mark.
    const cs = within(nav).getByRole('button', { name: 'Habilidades de computadora' });
    expect(cs.textContent).not.toContain('En inglés');
    const td = within(nav).getByRole('button', { name: 'Computadora de juguete' });
    expect(td.textContent).not.toContain('En inglés');

    // Early learning, Robot painter, and Paint studio stay marked "En inglés".
    const el = within(nav).getByRole('button', { name: /Letras y números/ });
    expect(el.textContent).toContain('En inglés');

    // Opening Early learning runs the whole area screen in English with lang="en".
    fireEvent.click(el);
    const areaHeading = await screen.findByRole('heading', { level: 1, name: 'Letters and numbers' });
    expect(areaHeading.closest('[lang="en"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Back to the meadow' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hear it again' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('Letras y números');
    expect(document.body.textContent).not.toContain('En inglés');
  });

  it('runs Computer skills in Spanish with badges on untranslated tiles and English inside big-letters', async () => {
    await renderShell('/area/computer-skills', { documents: spanishReady({ profile: OWL }) });
    const heading = await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    expect(heading).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Volver al prado' })).toBeTruthy();

    const nameTile = document.querySelector('[data-activity-tile="type-your-name"]');
    const bigLettersTile = document.querySelector('[data-activity-tile="big-letters"]');
    expect(nameTile?.textContent).not.toContain('En inglés');
    expect(bigLettersTile?.textContent).toContain('En inglés');

    // Opening an English-only activity inside a Spanish area switches completely to English.
    if (bigLettersTile !== null) fireEvent.click(bigLettersTile);
    expect(await screen.findByRole('button', { name: 'Hear it again' })).toBeTruthy();
    expect(document.querySelector('[lang="en"]')).not.toBeNull();
    expect(document.body.textContent).not.toContain('Escuchar otra vez');
  });

  it('keeps the English app completely in English with no Spanish marks', async () => {
    await renderShell('/home', { documents: englishReady() });
    const nav = await screen.findByRole('navigation', { name: 'The meadow' });
    expect(document.documentElement.lang).toBe('en');
    expect(nav.textContent).not.toContain('En inglés');
    expect(nav.textContent).not.toContain('El prado');
  });

  it('returns from English Early learning to the Spanish meadow with Spanish controls and caption', async () => {
    const harness = await renderShell('/home', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => `app://bundle/${locale ?? 'en'}/${clip}`,
    });

    const nav = await screen.findByRole('navigation', { name: 'El prado' });
    fireEvent.click(within(nav).getByRole('button', { name: /Letras y números/ }));
    await screen.findByRole('heading', { level: 1, name: 'Letters and numbers' });

    fireEvent.click(screen.getByRole('button', { name: 'Back to the meadow' }));
    const backNav = await screen.findByRole('navigation', { name: 'El prado' });
    expect(within(backNav).getByRole('button', { name: /Letras y números/ }).textContent).toContain('En inglés');
    expect(document.body.textContent).not.toContain('The meadow');
    expect(document.body.textContent).not.toContain('In English');
    await waitFor(() => {
      expect(harness.audio.caption).toBe('Elige un lugar para jugar.');
      expect(harness.audio.captionLocale).toBe('es');
    });
  });

  it('returns from English big-letters to Spanish Computer skills with Spanish controls and caption', async () => {
    const harness = await renderShell('/area/computer-skills', {
      documents: spanishReady({ profile: OWL, captions: true }),
      clipUrl: (clip, locale) => `app://bundle/${locale ?? 'en'}/${clip}`,
    });

    await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    const bigLettersTile = document.querySelector('[data-activity-tile="big-letters"]');
    if (bigLettersTile === null) throw new Error('Expected big-letters tile.');
    fireEvent.click(bigLettersTile);
    await screen.findByRole('button', { name: 'Hear it again' });

    const exit = document.querySelector('[data-control="exit"]');
    if (exit === null) throw new Error('Expected exit control.');
    fireEvent.click(exit);
    await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    expect(screen.getByRole('button', { name: 'Volver al prado' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('Pick a game');
    expect(document.body.textContent).not.toContain('In English');
    await waitFor(() => {
      expect(harness.audio.caption).toBe('Elige un juego.');
      expect(harness.audio.captionLocale).toBe('es');
    });
  });

  it('restores Spanish on the meadow after moving directly between two English-only places', async () => {
    const harness = await renderShell('/area/early-learning', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => `app://bundle/${locale ?? 'en'}/${clip}`,
    });

    await screen.findByRole('heading', { level: 1, name: 'Letters and numbers' });
    await harness.router.navigate({ to: '/paint' });
    await screen.findByRole('button', { name: 'Back to the meadow' });
    expect(document.querySelector('[lang="en"]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Back to the meadow' }));
    const backNav = await screen.findByRole('navigation', { name: 'El prado' });
    expect(within(backNav).getByRole('button', { name: /Letras y números/ }).textContent).toContain('En inglés');
    expect(document.body.textContent).not.toContain('The meadow');
    expect(document.body.textContent).not.toContain('In English');
    await waitFor(() => {
      expect(harness.audio.caption).toBe('Elige un lugar para jugar.');
      expect(harness.audio.captionLocale).toBe('es');
    });
  });

  it('restores Spanish after leaving Field guide and after a deep link to an English area', async () => {
    const harness = await renderShell('/guide', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => `app://bundle/${locale ?? 'en'}/${clip}`,
    });

    await screen.findByRole('button', { name: 'Back to the meadow' });
    expect(document.querySelector('[lang="en"]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the meadow' }));
    await screen.findByRole('navigation', { name: 'El prado' });
    expect(document.body.textContent).not.toContain('The meadow');
    expect(document.body.textContent).not.toContain('In English');
    await waitFor(() => {
      expect(harness.audio.caption).toBe('Elige un lugar para jugar.');
      expect(harness.audio.captionLocale).toBe('es');
    });
  });

  it('keeps Spanish on reload and across a parent corner round-trip after visiting an English area', async () => {
    const first = await renderShell('/area/early-learning', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => `app://bundle/${locale ?? 'en'}/${clip}`,
    });
    await screen.findByRole('heading', { level: 1, name: 'Letters and numbers' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to the meadow' }));
    await screen.findByRole('navigation', { name: 'El prado' });
    first.unmount();

    // Simulate reload directly on /area/early-learning, then navigate back to /home and /parent.
    const reloaded = await renderShell('/area/early-learning', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => `app://bundle/${locale ?? 'en'}/${clip}`,
    });
    await screen.findByRole('heading', { level: 1, name: 'Letters and numbers' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to the meadow' }));
    await screen.findByRole('navigation', { name: 'El prado' });
    await reloaded.router.navigate({ to: '/parent' });
    await screen.findByRole('dialog');
    await reloaded.router.navigate({ to: '/home' });
    await screen.findByRole('navigation', { name: 'El prado' });
    expect(document.body.textContent).not.toContain('The meadow');
    await waitFor(() => {
      expect(reloaded.audio.caption).toBe('Elige un lugar para jugar.');
      expect(reloaded.audio.captionLocale).toBe('es');
    });
  });

  it('falls back to English caption and lang when Spanish AreaScreen clips are missing', async () => {
    const englishPickClip = voiceClipName(activityShellStrings.pickAGame.speech, voiceProfileFor('en'));
    const harness = await renderShell('/area/computer-skills', {
      documents: spanishReady({ profile: OWL, captions: true }),
      clipUrl: (clip, locale) => (locale !== 'es' && clip === englishPickClip ? `app://bundle/en/${clip}` : undefined),
    });

    await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    await waitFor(() => {
      expect(harness.audio.caption).toBe('Pick a game.');
      expect(harness.audio.captionLocale).toBe('en');
    });
    expect(document.querySelector('.wk-caption-line')?.getAttribute('lang')).toBe('en');
    expect(
      (harness.audio.testLog ?? []).some(
        (entry) =>
          entry.kind === 'voice' &&
          entry.name === activityShellStrings.pickAGame.id &&
          entry.clip === englishPickClip &&
          entry.found === true,
      ),
    ).toBe(true);
    // Visible instruction matches caption and speech in both text and lang.
    const instruction = document.querySelector('.wk-instruction-text');
    expect(instruction?.textContent).toBe('Pick a game.');
    expect(instruction?.getAttribute('lang')).toBe('en');
  });

  it('gives the recently played tile the same "En inglés" badge and speech as the normal tile', async () => {
    const englishClip = voiceClipName('Big letters', voiceProfileFor('en'));
    const spanishBadgeClip = voiceClipName('En inglés', voiceProfileFor('es'));
    const harness = await renderShell('/area/computer-skills', {
      documents: spanishReady({ profile: OWL, recent: ['big-letters'] }),
      clipUrl: (clip, locale) => {
        if (locale === 'en' && clip === englishClip) return `app://bundle/en/${clip}`;
        if (locale === 'es' && clip === spanishBadgeClip) return `app://bundle/es/${clip}`;
        return undefined;
      },
    });

    await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    const normalTile = document.querySelector('[data-activity-tile="big-letters"]');
    const recentTile = document.querySelector('[data-recent-tile="big-letters"]');
    if (normalTile === null || recentTile === null) throw new Error('Expected normal and recent big-letters tiles.');
    expect(normalTile.textContent).toContain('En inglés');
    expect(recentTile.textContent).toContain('En inglés');
    // Both tiles expose separate title (lang="en") and badge (lang="es-419") texts to screen readers.
    expect(normalTile.querySelector('[lang="en"]')?.textContent).toBe('Big letters');
    expect(normalTile.querySelector('[lang="es-419"]')?.textContent).toBe('En inglés');
    expect(recentTile.getAttribute('aria-label')).toBeNull();
    const labelledBy = (recentTile.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
    const labelNodes = labelledBy.map((id) => document.getElementById(id));
    expect(labelNodes.map((node) => ({ text: node?.textContent, lang: node?.getAttribute('lang') }))).toEqual([
      { text: 'Big letters', lang: 'en' },
      { text: 'En inglés', lang: 'es-419' },
    ]);

    const voiceSince = (start: number) =>
      (harness.audio.testLog ?? [])
        .slice(start)
        .filter((entry) => entry.kind === 'voice')
        .map((entry) => ({ name: entry.name, clip: entry.clip, found: entry.found }));

    const expected = [
      { name: 'big-letters.title', clip: englishClip, found: true },
      { name: IN_ENGLISH_SPOKEN_ES.id, clip: spanishBadgeClip, found: true },
    ];

    const logStart = harness.audio.testLog?.length ?? 0;
    fireEvent.focus(normalTile);
    await waitFor(() => expect(voiceSince(logStart)).toEqual(expected));

    const recentStart = harness.audio.testLog?.length ?? 0;
    fireEvent.focus(recentTile);
    await waitFor(() => expect(voiceSince(recentStart)).toEqual(expected));
  });

  it('falls back to the bundled English Field guide clip when the special Spanish clips are absent', async () => {
    const spanishHomeClip = voiceClipName('Elige un lugar para jugar.', voiceProfileFor('es'));
    const englishGuideClip = voiceClipName(guideStrings.title.speech, voiceProfileFor('en'));
    const harness = await renderShell('/home', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => {
        if (locale === 'es' && clip === spanishHomeClip) return `app://bundle/es/${clip}`;
        if (locale !== 'es' && clip === englishGuideClip) return `app://bundle/en/${clip}`;
        return undefined;
      },
    });

    await screen.findByRole('navigation', { name: 'El prado' });
    const guideButton = screen.getByRole('button', { name: /Guía de campo/ });
    const start = harness.audio.testLog?.length ?? 0;
    fireEvent.focus(guideButton);
    await waitFor(() => {
      const voice = (harness.audio.testLog ?? []).slice(start).filter((entry) => entry.kind === 'voice');
      expect(voice.some((entry) => entry.clip === englishGuideClip && entry.found === true)).toBe(true);
    });
  });

  it.each(['none', 'some', 'all'] as const)(
    'matches visible instruction, caption, lang, speech, and replay on AreaScreen with %s Spanish clips',
    async (mode) => {
      const esAreaClip = voiceClipName('Habilidades de computadora', voiceProfileFor('es'));
      const esPickClip = voiceClipName('Elige un juego.', voiceProfileFor('es'));
      const enAreaClip = voiceClipName(activityShellStrings['computer-skills'].speech, voiceProfileFor('en'));
      const enPickClip = voiceClipName(activityShellStrings.pickAGame.speech, voiceProfileFor('en'));
      const presentEs = new Set(mode === 'all' ? [esAreaClip, esPickClip] : mode === 'some' ? [esAreaClip] : []);
      const presentEn = new Set([enAreaClip, enPickClip]);
      const harness = await renderShell('/area/computer-skills', {
        documents: spanishReady({ profile: OWL, captions: true }),
        clipUrl: (clip, locale) => {
          if (locale === 'es' && presentEs.has(clip)) return `app://bundle/es/${clip}`;
          if (locale !== 'es' && presentEn.has(clip)) return `app://bundle/en/${clip}`;
          return undefined;
        },
      });

      await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
      const expectText = mode === 'all' ? 'Elige un juego.' : 'Pick a game.';
      const expectLang = mode === 'all' ? 'es-419' : 'en';
      const expectLocale = mode === 'all' ? 'es' : 'en';

      await waitFor(() => {
        expect(harness.audio.caption).toBe(expectText);
        expect(harness.audio.captionLocale).toBe(expectLocale);
      });
      expect(document.querySelector('.wk-instruction-text')?.textContent).toBe(expectText);
      expect(document.querySelector('.wk-instruction-text')?.getAttribute('lang')).toBe(expectLang);
      expect(document.querySelector('.wk-caption-line')?.getAttribute('lang')).toBe(expectLang);

      const replayStart = harness.audio.testLog?.length ?? 0;
      fireEvent.click(screen.getByRole('button', { name: 'Escuchar otra vez' }));
      await waitFor(() => {
        const voice = (harness.audio.testLog ?? []).slice(replayStart).filter((entry) => entry.kind === 'voice');
        expect(voice.some((entry) => entry.name === activityShellStrings.pickAGame.id && entry.found === true)).toBe(
          true,
        );
      });
      expect(harness.audio.caption).toBe(expectText);
      expect(harness.audio.captionLocale).toBe(expectLocale);
    },
  );

  it.each(['none', 'all'] as const)(
    'matches visible instruction, caption, lang, speech, and replay on ActivityRun with %s Spanish clips',
    async (mode) => {
      const esClip = voiceClipName('Pasa por el pasto para despertar las flores.', voiceProfileFor('es'));
      const enClip = voiceClipName(wakeStrings.instruction.speech, voiceProfileFor('en'));
      const harness = await renderShell('/activity/wake-the-meadow', {
        documents: spanishReady({ profile: FOX, captions: true }),
        clipUrl: (clip, locale) => {
          if (locale === 'es' && mode === 'all' && clip === esClip) return `app://bundle/es/${clip}`;
          if (locale !== 'es' && clip === enClip) return `app://bundle/en/${clip}`;
          return undefined;
        },
      });

      const expectText =
        mode === 'all' ? 'Pasa por el pasto para despertar las flores.' : englishText(wakeStrings.instruction);
      const expectLang = mode === 'all' ? 'es-419' : 'en';
      await waitFor(() => {
        expect(document.querySelector('.wk-instruction-text')?.textContent).toBe(expectText);
        expect(harness.audio.caption).toBe(expectText);
      });
      expect(document.querySelector('.wk-instruction-text')?.getAttribute('lang')).toBe(expectLang);
      expect(document.querySelector('.wk-caption-line')?.getAttribute('lang')).toBe(expectLang);
      expect(
        (harness.audio.testLog ?? []).some(
          (entry) =>
            entry.kind === 'voice' &&
            entry.name === wakeStrings.instruction.id &&
            entry.clip === (mode === 'all' ? esClip : enClip) &&
            entry.found === true,
        ),
      ).toBe(true);
      expect(await replayedClips(harness.audio, 1)).toEqual([{ clip: mode === 'all' ? esClip : enClip, found: true }]);
      expect(harness.audio.caption).toBe(expectText);
    },
  );

  it.each(['none', 'all'] as const)(
    'matches visible instruction, caption, lang, and speech on StepPicker with %s Spanish clips',
    async (mode) => {
      const esClip = voiceClipName('Elige una lección.', voiceProfileFor('es'));
      const enClip = voiceClipName(activityShellStrings.chooseLesson.speech, voiceProfileFor('en'));
      const docs = spanishReady({ profile: BEAR, captions: true });
      const harness = await renderShell('/activity/shortcut-workshop', {
        documents: {
          ...docs,
          [documentNames.progress(BEAR.id)]: json({
            ...progressDocument.defaults(),
            activities: {
              'shortcut-workshop': {
                difficulty: 1,
                furthestStep: 1,
                recentRounds: [],
                daysPracticed: ['2026-11-14'],
              },
            },
          }),
        },
        clipUrl: (clip, locale) => {
          if (locale === 'es' && mode === 'all' && clip === esClip) return `app://bundle/es/${clip}`;
          if (locale !== 'es' && clip === enClip) return `app://bundle/en/${clip}`;
          return undefined;
        },
      });

      const expectText = mode === 'all' ? 'Elige una lección.' : englishText(activityShellStrings.chooseLesson);
      const expectLang = mode === 'all' ? 'es-419' : 'en';
      await waitFor(() => {
        expect(document.querySelector('.wk-instruction-text')?.textContent).toBe(expectText);
        expect(harness.audio.caption).toBe(expectText);
      });
      expect(document.querySelector('.wk-instruction-text')?.getAttribute('lang')).toBe(expectLang);
      expect(document.querySelector('.wk-caption-line')?.getAttribute('lang')).toBe(expectLang);
      expect(
        (harness.audio.testLog ?? []).some(
          (entry) =>
            entry.kind === 'voice' &&
            entry.name === activityShellStrings.chooseLesson.id &&
            entry.clip === (mode === 'all' ? esClip : enClip) &&
            entry.found === true,
        ),
      ).toBe(true);
    },
  );

  it.each(['none', 'some', 'all'] as const)(
    'matches visible heading, finish line, caption, lang, and replay on FinishScreen with %s Spanish clips',
    async (mode) => {
      const esDone = voiceClipName('Listo.', voiceProfileFor('es'));
      const esLine = voiceClipName('Moviste el puntero por el prado.', voiceProfileFor('es'));
      const enDone = voiceClipName(feedbackStrings.allDone.speech, voiceProfileFor('en'));
      const enLine = voiceClipName(csFinishStrings['wake-the-meadow'].speech, voiceProfileFor('en'));
      const presentEs = new Set(mode === 'all' ? [esDone, esLine] : mode === 'some' ? [esDone] : []);
      const presentEn = new Set([enDone, enLine]);
      const harness = await renderShell('/home', {
        documents: spanishReady({ profile: OWL, captions: true }),
        clipUrl: (clip, locale) => {
          if (locale === 'es' && presentEs.has(clip)) return `app://bundle/es/${clip}`;
          if (locale !== 'es' && presentEn.has(clip)) return `app://bundle/en/${clip}`;
          return undefined;
        },
      });
      await screen.findByRole('navigation', { name: 'El prado' });
      // Render FinishScreen inside the real LocaleProvider/AudioProvider context on a Spanish screen.
      const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
        await import('@tanstack/react-router');
      const { render } = await import('@testing-library/react');
      const { AudioProvider } = await import('../../audio/AudioProvider.tsx');
      const { SessionProvider } = await import('../session/SessionProvider.tsx');
      const finishRoot = createRootRoute({
        component: () => (
          <SessionProvider store={harness.store}>
            <AudioProvider engine={harness.audio}>
              <LocaleProvider>
                <FinishScreen definition={wakeTheMeadow} onPlayAgain={() => undefined} />
              </LocaleProvider>
            </AudioProvider>
          </SessionProvider>
        ),
      });
      const finishRouter = createRouter({
        routeTree: finishRoot,
        history: createMemoryHistory({ initialEntries: ['/finish'] }),
      });
      cleanup();
      render(<RouterProvider router={finishRouter} />);

      const expectHeading = mode === 'none' ? englishText(feedbackStrings.allDone) : 'Listo.';
      const expectHeadingLang = mode === 'none' ? 'en' : 'es-419';
      const expectLine =
        mode === 'all' ? 'Moviste el puntero por el prado.' : englishText(csFinishStrings['wake-the-meadow']);
      const expectLineLang = mode === 'all' ? 'es-419' : 'en';
      await screen.findByRole('heading', { level: 1, name: expectHeading });
      expect(screen.getByRole('heading', { level: 1 }).getAttribute('lang')).toBe(expectHeadingLang);
      const lineEl = document.querySelector('.wk-finish-line');
      expect(lineEl?.textContent).toBe(expectLine);
      expect(lineEl?.getAttribute('lang')).toBe(expectLineLang);
      await waitFor(() => {
        expect(harness.audio.caption).toBe(`${expectHeading} ${expectLine}`);
      });
      expect(await replayedClips(harness.audio, 2)).toEqual([
        { clip: mode === 'none' ? enDone : esDone, found: true },
        { clip: mode === 'all' ? esLine : enLine, found: true },
      ]);
      expect(harness.audio.caption).toBe(`${expectHeading} ${expectLine}`);
    },
  );

  it.each(['none', 'all'] as const)(
    'matches visible heading, caption, lang, and replay on ClosingScreen with %s Spanish clips',
    async (mode) => {
      const esClip = voiceClipName('Es hora de hacer otra cosa.', voiceProfileFor('es'));
      const enClip = voiceClipName(closingStrings.heading.speech, voiceProfileFor('en'));
      const harness = await renderShell('/closing', {
        documents: spanishReady({ captions: true }),
        clipUrl: (clip, locale) => {
          if (locale === 'es' && mode === 'all' && clip === esClip) return `app://bundle/es/${clip}`;
          if (locale !== 'es' && clip === enClip) return `app://bundle/en/${clip}`;
          return undefined;
        },
      });
      const expectText = mode === 'all' ? 'Es hora de hacer otra cosa.' : englishText(closingStrings.heading);
      const expectLang = mode === 'all' ? 'es-419' : 'en';
      const heading = await screen.findByRole('heading', { level: 1, name: expectText });
      expect(heading.getAttribute('lang')).toBe(expectLang);
      await waitFor(() => {
        expect(harness.audio.caption).toBe(expectText);
      });
      expect(document.querySelector('.wk-caption-line')?.getAttribute('lang')).toBe(expectLang);
      expect(await replayedClips(harness.audio, 1)).toEqual([{ clip: mode === 'all' ? esClip : enClip, found: true }]);
      expect(harness.audio.caption).toBe(expectText);
    },
  );
});
