// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { documentNames } from '../../core/platform/names.ts';
import { clearLocaleOverlay, setActiveLocale } from '../../core/strings/defineStrings.ts';
import { appDocument, profilesDocument, progressDocument, settingsDocument } from '../../core/storage/schemas.ts';
import { voiceClipName, voiceProfileFor } from '../../core/strings/voice.ts';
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

const spanishReady = (
  overrides: {
    profile?: typeof FOX | typeof OWL;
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
    const englishPickClip = voiceClipName('Pick a game', voiceProfileFor('en'));
    const harness = await renderShell('/area/computer-skills', {
      documents: spanishReady({ captions: true }),
      clipUrl: (clip, locale) => (locale !== 'es' && clip === englishPickClip ? `app://bundle/en/${clip}` : undefined),
    });

    await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    await waitFor(() => {
      expect(harness.audio.caption).toBe('Pick a game.');
      expect(harness.audio.captionLocale).toBe('en');
    });
    expect(document.querySelector('.wk-caption-line')?.getAttribute('lang')).toBe('en');
  });

  it('gives the recently played tile the same "En inglés" badge and speech as the normal tile', async () => {
    const englishClip = voiceClipName('Big letters', voiceProfileFor('en'));
    const spanishBadgeClip = voiceClipName(IN_ENGLISH_SPOKEN_ES.speech, voiceProfileFor('es'));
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
});
