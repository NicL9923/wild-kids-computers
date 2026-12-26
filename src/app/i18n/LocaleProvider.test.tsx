// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { clearLocaleOverlay, setActiveLocale } from '../../core/strings/defineStrings.ts';
import { appDocument, profilesDocument } from '../../core/storage/schemas.ts';
import { json, renderShell } from '../testing/shellHarness.tsx';

afterEach(() => {
  cleanup();
  setActiveLocale('en');
  clearLocaleOverlay('es');
  document.documentElement.lang = 'en';
});

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;

const spanishReady = () => ({
  app: json({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: 'fox-kid', language: 'es' }),
  profiles: json({ ...profilesDocument.defaults(), profiles: [FOX] }),
});

const englishReady = () => ({
  app: json({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: 'fox-kid', language: 'en' }),
  profiles: json({ ...profilesDocument.defaults(), profiles: [FOX] }),
});

describe('LocaleProvider and English-only place scoping', () => {
  it('shows Spanish home map with "En inglés" marks on untranslated places and English inside them', async () => {
    await renderShell('/home', { documents: spanishReady() });

    const nav = await screen.findByRole('navigation', { name: 'El prado' });
    expect(document.documentElement.lang).toBe('es-419');

    // Computer skills has pop-the-seed-pods in band-3-5 so it has no "En inglés" mark.
    const cs = within(nav).getByRole('button', { name: 'Habilidades de computadora' });
    expect(cs.textContent).not.toContain('En inglés');

    // Toy computer, Early learning, Robot painter, and Paint studio stay marked "En inglés".
    const td = within(nav).getByRole('button', { name: /Computadora de juguete/ });
    expect(td.textContent).toContain('En inglés');

    // Opening Toy computer runs the whole area screen in English with lang="en".
    fireEvent.click(td);
    const areaHeading = await screen.findByRole('heading', { level: 1, name: 'Toy computer' });
    expect(areaHeading.closest('[lang="en"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Back to the meadow' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hear it again' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('Computadora de juguete');
    expect(document.body.textContent).not.toContain('En inglés');
  });

  it('runs Computer skills in Spanish with badges on untranslated tiles and Spanish inside pop-the-seed-pods', async () => {
    await renderShell('/area/computer-skills', { documents: spanishReady() });
    const heading = await screen.findByRole('heading', { level: 1, name: 'Habilidades de computadora' });
    expect(heading).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Volver al prado' })).toBeTruthy();

    const podsTile = document.querySelector('[data-activity-tile="pop-the-seed-pods"]');
    const wakeTile = document.querySelector('[data-activity-tile="wake-the-meadow"]');
    expect(podsTile?.textContent).not.toContain('En inglés');
    expect(wakeTile?.textContent).toContain('En inglés');

    // Opening an English-only activity inside a Spanish area switches completely to English.
    if (wakeTile !== null) fireEvent.click(wakeTile);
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
});
