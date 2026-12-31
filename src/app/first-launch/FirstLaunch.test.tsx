// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { describeDevice } from '../../core/platform/device.ts';
import { documentNames } from '../../core/platform/names.ts';
import {
  appDocument,
  MAX_PROFILE_NAME_LENGTH,
  profilesDocument,
  settingsDocument,
} from '../../core/storage/schemas.ts';
import { voiceClipName, voiceProfileFor } from '../../core/strings/voice.ts';
import { strings as platformStrings } from '../../platform/strings.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { strings as profileStrings } from '../profiles/strings.ts';
import { json, renderShell } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const next = () => fireEvent.click(screen.getByRole('button', { name: strings.next.text }));
const pickEnglish = async () => fireEvent.click(await screen.findByRole('button', { name: 'English' }));
const pickSpanish = async () => fireEvent.click(await screen.findByRole('button', { name: 'Español' }));
const heading = (text: string) => screen.findByRole('heading', { level: 1, name: text });

function savedJson(
  harness: Awaited<ReturnType<typeof renderShell>>,
  name: Parameters<typeof harness.fake.documents.get>[0],
): unknown {
  return JSON.parse(harness.fake.documents.get(name) ?? 'null');
}

const FOX = { id: 'fox-kid', avatarId: 'fox', colorId: 'sky', band: 'band-3-5' } as const;
/** A first launch closed after the profile was saved: it comes back at the sound check. */
const resumed = () => ({ app: json(appDocument.defaults()), profiles: json({ version: 1, profiles: [FOX] }) });

describe('first launch', () => {
  it('walks a new install from an animal to the home map, speaking each step, and saves the choices', async () => {
    const harness = await renderShell('/');
    await pickEnglish();
    expect(harness.spoken()).toEqual([]);
    await heading(strings.animalHeading.text);

    // Next before a choice explains what is missing, out loud, instead of a silent disabled button.
    next();
    expect(screen.getByText(strings.pickAnimalFirst.text)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['avatar-owl'].text }));
    next();

    await heading(strings.colorHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['color-fern'].text }));
    const name = screen.getByLabelText(strings.nameLabel.text);
    expect(name).toHaveProperty('maxLength', MAX_PROFILE_NAME_LENGTH);
    fireEvent.change(name, { target: { value: '  Ada ' } });
    next();

    await heading(strings.bandHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(profileStrings['band-band-6-8'].text) }));
    expect(screen.queryByRole('switch', { name: strings.firstShelfShowEverything.text })).toBeNull();
    next();

    await heading(strings.sessionHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: strings['session-30'].text }));
    next();

    await heading(strings.soundHeading.text);
    fireEvent.click(screen.getByRole('button', { name: strings.playSound.text }));
    fireEvent.click(screen.getByRole('button', { name: strings.heardNo.text }));
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toContain(strings.volumeHint.text);
    // One way forward, which works whether or not the computer made a sound. The replay control
    // has a picture and no text.
    const labelled = screen.getAllByRole('button').flatMap((button) => button.textContent || []);
    expect(labelled).toEqual([
      strings.playSound.text,
      strings.heardYes.text,
      strings.heardNo.text,
      strings.back.text,
      strings.next.text,
    ]);
    next();

    await heading(strings.kioskHeading.text);
    fireEvent.click(screen.getByRole('switch', { name: strings.kioskLabel.text }));
    fireEvent.click(screen.getByRole('button', { name: strings.finish.text }));

    await screen.findByRole('navigation', { name: homeStrings.title.text });
    expect(harness.router.state.location.pathname).toBe('/home');
    const saved = profilesDocument.schema.parse(savedJson(harness, 'profiles'));
    expect(saved.profiles).toHaveLength(1);
    const createdId = saved.profiles[0]?.id ?? '';
    expect(typeof createdId).toBe('string');
    expect(saved.profiles[0]).toMatchObject({ avatarId: 'owl', colorId: 'fern', band: 'band-6-8', name: 'Ada' });
    await harness.store.flush();
    const childSettings = settingsDocument.schema.parse(savedJson(harness, documentNames.settings(createdId)));
    expect(childSettings).toMatchObject({ sessionLengthMinutes: 30, firstShelf: false });
    const app = appDocument.schema.parse(savedJson(harness, 'app'));
    expect(app).toMatchObject({ firstLaunchDone: true, kioskLock: true, lastActiveProfileId: createdId });
    expect(harness.windowCalls).toContain('kiosk true');

    const spoken = harness.spoken();
    for (const step of [
      strings.animalHeading,
      strings.colorHeading,
      strings.bandHeading,
      strings.sessionHeading,
      strings.soundHeading,
      strings.kioskHeading,
    ]) {
      expect(spoken).toContain(step.id);
    }
    expect(spoken).toEqual(
      expect.arrayContaining([profileStrings['avatar-owl'].id, strings.testSentence.id, strings.pickAnimalFirst.id]),
    );
    expect(strings.nameLabel.kind).toBe('silent');
    expect(strings.nameHint.kind).toBe('silent');
    expect(strings.kioskLabel.kind).toBe('silent');
  });

  it('offers Spanish before anything is spoken and switches first launch into Spanish', async () => {
    const spanishAnimalClip = voiceClipName('¡Hola! Elige un animal para jugar.', voiceProfileFor('es'));
    const harness = await renderShell('/', {
      clipUrl: (clip, locale) =>
        locale === 'es' && clip === spanishAnimalClip ? `app://bundle/es/${clip}` : undefined,
    });
    await screen.findByRole('button', { name: 'Español' });
    expect(harness.spoken()).toEqual([]);
    await pickSpanish();
    const shown = await heading('¡Hola! Elige un animal para jugar.');
    expect(shown.getAttribute('lang')).toBe('es-419');
    expect(document.documentElement.lang).toBe('es-419');
    await waitFor(() => {
      const app = appDocument.schema.parse(savedJson(harness, 'app'));
      expect(app.language).toBe('es');
    });
  });

  it('falls back to English heading and lang in first launch when the Spanish clip is missing', async () => {
    const englishAnimalClip = voiceClipName(strings.animalHeading.speech, voiceProfileFor('en'));
    const harness = await renderShell('/', {
      clipUrl: (clip, locale) =>
        locale !== 'es' && clip === englishAnimalClip ? `app://bundle/en/${clip}` : undefined,
    });
    await screen.findByRole('button', { name: 'Español' });
    await pickSpanish();
    const shown = await heading(strings.animalHeading.text);
    expect(shown.getAttribute('lang')).toBe('en');
    await waitFor(() => {
      const app = appDocument.schema.parse(savedJson(harness, 'app'));
      expect(app.language).toBe('es');
    });
  });

  it('goes on to the last step when the grown-up answers yes', async () => {
    await renderShell('/', { documents: resumed() });
    await pickEnglish();
    await heading(strings.soundHeading.text);
    expect(screen.queryByRole('button', { name: strings.heardYes.text })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: strings.playSound.text }));
    fireEvent.click(screen.getByRole('button', { name: strings.heardYes.text }));
    await heading(strings.kioskHeading.text);
  });

  it('ends a computer setup in plain words and points to the padlock', async () => {
    const harness = await renderShell('/', { documents: resumed() });
    await pickEnglish();
    await heading(strings.soundHeading.text);
    next();
    await heading(strings.kioskHeading.text);
    for (const line of [strings.kioskAbout, strings.kioskLimit, strings.padlockAbout, strings.pinAdvice]) {
      expect(screen.getByText(line.text)).toBeTruthy();
    }
    // The child hears what the lock does and where the grown-ups' way in is.
    expect(harness.spoken()).toEqual(
      expect.arrayContaining([strings.kioskHeading.id, strings.kioskAbout.id, strings.padlockAbout.id]),
    );
    expect(document.body.textContent).not.toMatch(/kiosk|best effort/i);
  });

  it('describes Guided Access on an iPhone or iPad, step by step, and points to the padlock', async () => {
    const ios = describeDevice({
      host: 'ios',
      touchPrimary: true,
      anyFinePointer: false,
      screenShortSide: 820,
      typedOnKeys: false,
    });
    const harness = await renderShell('/', { documents: resumed(), traits: ios });
    await pickEnglish();
    await heading(strings.soundHeading.text);
    next();
    await heading(platformStrings.guidedHeading.text);
    expect(screen.getByText(platformStrings.guidedSteps.text)).toBeTruthy();
    expect(screen.getByText(strings.padlockAbout.text)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(harness.spoken()).toEqual(expect.arrayContaining([platformStrings.guidedAbout.id, strings.padlockAbout.id]));
  });

  it('changes the saved profile instead of adding another when the adult goes back after the band', async () => {
    const harness = await renderShell('/');
    await pickEnglish();
    await heading(strings.animalHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['avatar-fox'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: profileStrings['color-sky'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    next();
    await heading(strings.sessionHeading.text);
    fireEvent.click(screen.getByRole('button', { name: strings.back.text }));
    fireEvent.click(await screen.findByRole('radio', { name: new RegExp(profileStrings['band-band-9-12'].text) }));
    next();
    await heading(strings.sessionHeading.text);
    await waitFor(() => {
      const saved = profilesDocument.schema.parse(savedJson(harness, 'profiles'));
      expect(saved.profiles.map((profile) => profile.band)).toEqual(['band-9-12']);
    });
    await harness.store.flush();
    const id = profilesDocument.schema.parse(savedJson(harness, 'profiles')).profiles[0]?.id ?? '';
    expect(settingsDocument.schema.parse(savedJson(harness, documentNames.settings(id))).firstShelf).toBe(false);
  });

  it('defaults firstShelf on for new ages 3 to 5 children and allows skipping session length', async () => {
    const harness = await renderShell('/');
    await pickEnglish();
    await heading(strings.animalHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['avatar-fox'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: profileStrings['color-sky'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    const showAllSwitch = screen.getByRole('switch', { name: strings.firstShelfShowEverything.text });
    expect(showAllSwitch.getAttribute('aria-checked')).toBe('false');
    next();

    // Skipping session length leaves it off (null).
    await heading(strings.sessionHeading.text);
    expect(screen.getByRole('radio', { name: strings['session-off'].text })).toHaveProperty('checked', true);
    next();
    await heading(strings.soundHeading.text);
    next();
    await heading(strings.kioskHeading.text);
    fireEvent.click(screen.getByRole('button', { name: strings.finish.text }));
    await screen.findByRole('navigation', { name: homeStrings.title.text });

    await harness.store.flush();
    const id = profilesDocument.schema.parse(savedJson(harness, 'profiles')).profiles[0]?.id ?? '';
    expect(settingsDocument.schema.parse(savedJson(harness, documentNames.settings(id)))).toMatchObject({
      firstShelf: true,
      sessionLengthMinutes: null,
    });
  });

  it('lets a parent turn on Show everything during setup for ages 3 to 5', async () => {
    const harness = await renderShell('/');
    await pickEnglish();
    await heading(strings.animalHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['avatar-fox'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: profileStrings['color-sky'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    fireEvent.click(screen.getByRole('switch', { name: strings.firstShelfShowEverything.text }));
    next();
    await heading(strings.sessionHeading.text);
    await harness.store.flush();
    const id = profilesDocument.schema.parse(savedJson(harness, 'profiles')).profiles[0]?.id ?? '';
    expect(settingsDocument.schema.parse(savedJson(harness, documentNames.settings(id))).firstShelf).toBe(false);
  });

  it('stays on the band step and says so when the player could not be saved, and goes on once it is', async () => {
    const harness = await renderShell('/');
    await pickEnglish();
    await heading(strings.animalHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['avatar-fox'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: profileStrings['color-sky'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    harness.fake.failNext('write', 'profiles', new Error('disk full'));
    next();
    await screen.findByText(strings.saveProblem.text);
    expect(screen.getByRole('heading', { level: 1, name: strings.bandHeading.text })).toBeDefined();
    expect(harness.store.getSnapshot()).toMatchObject({ profiles: [], activeProfile: null });

    next();
    await heading(strings.sessionHeading.text);
    expect(harness.store.getSnapshot().profiles).toHaveLength(1);
    expect(harness.store.getSnapshot().activeProfile?.id).toBe(harness.store.getSnapshot().profiles[0]?.id);
  });

  it('resumes at the sound check with the saved profile when the app closed midway', async () => {
    const harness = await renderShell('/', { documents: resumed() });
    await screen.findByRole('button', { name: 'English' });
    expect(screen.queryByRole('button', { name: strings.back.text })).toBeNull();
    await pickEnglish();
    await heading(strings.soundHeading.text);
    expect(screen.getByRole('button', { name: strings.back.text })).toBeTruthy();
    next();
    await heading(strings.kioskHeading.text);
    fireEvent.click(screen.getByRole('button', { name: strings.finish.text }));
    await screen.findByRole('navigation', { name: homeStrings.title.text });
    expect(profilesDocument.schema.parse(savedJson(harness, 'profiles')).profiles).toEqual([FOX]);
    expect(harness.windowCalls).not.toContain('kiosk true');
  });

  it('disables Back while saving the profile, ignores a rapid second Next, and clears a save error on Back', async () => {
    const harness = await renderShell('/');
    await pickEnglish();
    await heading(strings.animalHeading.text);
    fireEvent.click(screen.getByRole('radio', { name: profileStrings['avatar-fox'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: profileStrings['color-sky'].text }));
    next();
    fireEvent.click(await screen.findByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));

    // First attempt fails: going back must clear the stale error message.
    harness.fake.failNext('write', 'profiles', new Error('disk full'));
    next();
    await screen.findByText(strings.saveProblem.text);
    fireEvent.click(screen.getByRole('button', { name: strings.back.text }));
    await heading(strings.colorHeading.text);
    expect(screen.queryByText(strings.saveProblem.text)).toBeNull();
    next();
    await heading(strings.bandHeading.text);

    // Second attempt is slow: Back is disabled while saving, and two synchronous clicks before
    // React disables Next still create only one profile.
    harness.fake.holdWrites();
    act(() => {
      next();
      next();
    });
    await harness.fake.heldWritesReach(1);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: strings.back.text }).disabled).toBe(true);

    harness.fake.resumeWrites();
    await heading(strings.sessionHeading.text);
    await harness.store.flush();
    expect(profilesDocument.schema.parse(savedJson(harness, 'profiles')).profiles).toHaveLength(1);
  });
});
