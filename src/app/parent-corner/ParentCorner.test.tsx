// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AVATAR_IDS } from '../../components/ui/avatars.ts';
import { PROFILE_COLOR_IDS } from '../../components/ui/profileColors.ts';
import { BridgeError } from '../../core/platform/bridge.ts';
import { describeDevice } from '../../core/platform/device.ts';
import { documentNames } from '../../core/platform/names.ts';
import { hashParentPin, verifyParentPin } from '../../core/storage/parentPin.ts';
import { appDocument, MAX_PROFILE_NAME_LENGTH, settingsDocument } from '../../core/storage/schemas.ts';
import { allActivityModules, activityById } from '../../registry/activities.ts';
import { strings as captionStrings } from '../captions/strings.ts';
import { strings as homeStrings } from '../home/strings.ts';
import { strings as gateStrings } from '../parent-gate/strings.ts';
import { strings as profileStrings } from '../profiles/strings.ts';
import { json, renderShell, savedProfiles, type ShellHarness } from '../testing/shellHarness.tsx';
import { strings } from './strings.ts';
import {
  FOX,
  FOX_CHOICE,
  lookAt,
  openCorner,
  openTab,
  OWL,
  OWL_CHOICE,
  passGate,
  region,
} from './testing/openCorner.tsx';

afterEach(cleanup);

/** The row of one child in the list of children. */
function rowOf(profileId: string): HTMLElement {
  const row = region(strings.children)
    .getAllByRole('listitem')
    .find((item) => item.dataset.profile === profileId);
  if (row === undefined) throw new Error(`No row for ${profileId}.`);
  return row;
}

const saved = (harness: ShellHarness, name: Parameters<ShellHarness['fake']['documents']['get']>[0]): unknown =>
  JSON.parse(harness.fake.documents.get(name) ?? 'null');

const alertText = () =>
  screen
    .getAllByRole('alert')
    .map((alert) => alert.textContent)
    .join();

const sessionChoices = () => within(screen.getByRole('group', { name: strings.sessionLength.text }));

describe('parent corner', () => {
  it('stays behind the gate and uses the adult look whatever the child band', async () => {
    await openCorner();
    expect(document.documentElement.getAttribute('data-band')).toBe('band-9-12');
  });

  it('changes the child looked at and never who is playing', async () => {
    const harness = await openCorner();
    openTab('settings');
    fireEvent.click(sessionChoices().getByRole('radio', { name: strings['session-30'].text }));
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).sessionLengthMinutes).toBe(
        30,
      ),
    );

    lookAt(OWL_CHOICE);
    await waitFor(() =>
      expect(sessionChoices().getByRole('radio', { name: strings['session-off'].text })).toHaveProperty(
        'checked',
        true,
      ),
    );
    fireEvent.click(screen.getByRole('switch', { name: captionStrings.showWords.text }));
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(OWL.id))).captions).toBe(true),
    );

    expect(harness.store.getSnapshot().activeProfile?.id).toBe(FOX.id);
    expect(appDocument.schema.parse(saved(harness, 'app')).lastActiveProfileId).toBe(FOX.id);
    expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).captions).toBe(false);
  });

  it('previews the child text size and spacing on the preview alone', async () => {
    await openCorner();
    openTab('settings');
    fireEvent.click(
      within(screen.getByRole('group', { name: strings.textSize.text })).getByRole('radio', {
        name: strings['text-size-larger'].text,
      }),
    );
    const preview = screen.getByText(strings.previewText.text);
    expect(preview.dataset).toMatchObject({ band: 'band-3-5', textSize: 'larger', letterSpacing: 'standard' });
    expect(document.documentElement.getAttribute('data-text-size')).toBeNull();
  });

  it('adds a child only after an age band is picked, and edits a name away', async () => {
    const harness = await openCorner();
    openTab('family');
    fireEvent.click(screen.getByRole('button', { name: strings.addChild.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.addTitle.text });
    // Age band comes first with nothing chosen yet.
    const groups = within(dialog).getAllByRole('group');
    expect(groups[0]?.textContent).toContain(strings.bandLabel.text);
    expect(
      within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }),
    ).toHaveProperty('checked', false);
    // A new child starts with an animal and a color no other child has.
    expect(within(dialog).getByRole('radio', { name: profileStrings['avatar-rabbit'].text })).toHaveProperty(
      'checked',
      true,
    );
    const name = within(dialog).getByLabelText(strings.nameLabel.text);
    expect(name).toHaveProperty('maxLength', MAX_PROFILE_NAME_LENGTH);
    fireEvent.change(name, { target: { value: 'Bo' } });
    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    expect(within(dialog).getByRole('alert').textContent).toBe(strings.bandRequired.text);
    expect(harness.store.getSnapshot().profiles).toHaveLength(2);

    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-9-12'].text) }));
    expect(within(dialog).getByRole('alert').textContent).toBe('');
    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    await waitFor(() =>
      expect(harness.store.getSnapshot().profiles.map((p) => p.name)).toEqual([undefined, 'Ada', 'Bo']),
    );
    expect(harness.store.getSnapshot().profiles[2]?.band).toBe('band-9-12');

    const owlRow = rowOf(OWL.id);
    fireEvent.click(within(owlRow).getByRole('button', { name: strings.edit.text }));
    const edit = await screen.findByRole('dialog', { name: strings.editTitle.text });
    fireEvent.change(within(edit).getByLabelText(strings.nameLabel.text), { target: { value: '  ' } });
    fireEvent.click(within(edit).getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(harness.store.getSnapshot().profiles[1]).toEqual({ ...OWL, name: undefined }));
    expect('name' in (harness.store.getSnapshot().profiles[1] ?? {})).toBe(false);
  });

  it('suggests an unused pair when every animal and color already appears', async () => {
    const profiles = AVATAR_IDS.map((avatarId, index) => ({
      ...FOX,
      id: avatarId,
      avatarId,
      colorId: PROFILE_COLOR_IDS[index % PROFILE_COLOR_IDS.length] ?? 'sun',
    }));
    const harness = await openCorner({ documents: savedProfiles(profiles, 'fox') });
    openTab('family');
    fireEvent.click(screen.getByRole('button', { name: strings.addChild.text }));
    const dialog = within(await screen.findByRole('dialog', { name: strings.addTitle.text }));
    fireEvent.click(dialog.getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    fireEvent.click(dialog.getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(harness.store.getSnapshot().profiles).toHaveLength(profiles.length + 1));
    const pairs = harness.store.getSnapshot().profiles.map((p) => [p.avatarId, p.colorId].join('/'));
    expect(new Set(pairs).size).toBe(profiles.length + 1);
  });

  it.each(['add', 'edit'])('warns about matching choices on %s until the pair is distinct', async (mode) => {
    const harness = await openCorner();
    openTab('family');
    fireEvent.click(
      mode === 'add'
        ? screen.getByRole('button', { name: strings.addChild.text })
        : within(rowOf(OWL.id)).getByRole('button', { name: strings.edit.text }),
    );
    const dialog = within(await screen.findByRole('dialog'));
    if (mode === 'add') {
      fireEvent.click(dialog.getByRole('radio', { name: new RegExp(profileStrings['band-band-6-8'].text) }));
    }
    fireEvent.click(dialog.getByRole('radio', { name: profileStrings['avatar-fox'].text }));
    fireEvent.click(dialog.getByRole('radio', { name: profileStrings['color-sky'].text }));
    const save = dialog.getByRole('button', { name: strings.save.text });
    expect(save).toHaveProperty('disabled', true);
    expect(dialog.getByRole('alert').textContent).toContain(strings.duplicatePair.text);
    fireEvent.click(dialog.getByRole('radio', { name: profileStrings['color-night'].text }));
    expect(dialog.queryByText(strings.duplicatePair.text)).toBeNull();
    fireEvent.click(save);
    await waitFor(() =>
      expect(harness.store.getSnapshot().profiles.at(-1)).toMatchObject({ avatarId: 'fox', colorId: 'night' }),
    );
  });

  it('keeps existing matching profiles editable and numbers the same child in the picker and the list', async () => {
    const twin = { ...FOX, id: 'second-fox' };
    const harness = await openCorner({ documents: savedProfiles([twin, FOX], FOX.id) });
    const picker = within(screen.getByRole('group', { name: strings.lookingAt.text }));
    expect(picker.getAllByRole('radio')).toHaveLength(2);
    lookAt(/2/);
    await waitFor(() => expect(harness.store.getSnapshot().inView?.profileId).toBe(twin.id));
    openTab('family');
    const row = within(rowOf(twin.id));
    expect(rowOf(twin.id).textContent).toContain('2');
    fireEvent.click(row.getByRole('button', { name: strings.edit.text }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByRole('alert').textContent).toContain(strings.duplicatePair.text);
    fireEvent.change(dialog.getByLabelText(strings.nameLabel.text), { target: { value: 'Bo' } });
    fireEvent.click(dialog.getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(harness.store.getSnapshot().profiles).toEqual([{ ...twin, name: 'Bo' }, FOX]));
  });

  it('keeps the new child dialog open and says so when the child could not be added, and adds them on try again', async () => {
    const harness = await openCorner();
    openTab('family');
    harness.fake.failNext('write', 'profiles', new Error('disk full'));
    fireEvent.click(screen.getByRole('button', { name: strings.addChild.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.addTitle.text });
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    fireEvent.change(within(dialog).getByLabelText(strings.nameLabel.text), { target: { value: 'Bo' } });
    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    await within(dialog).findByText(strings.addProblem.text);
    expect(harness.store.getSnapshot().profiles.map((p) => p.id)).toEqual([FOX.id, OWL.id]);

    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: strings.addTitle.text })).toBeNull());
    expect(harness.store.getSnapshot().profiles.map((p) => p.name)).toEqual([undefined, 'Ada', 'Bo']);
  });

  it('recovers when creating a child throws synchronously instead of wedging the dialog', async () => {
    const harness = await openCorner();
    openTab('family');
    fireEvent.click(screen.getByRole('button', { name: strings.addChild.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.addTitle.text });
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    fireEvent.change(within(dialog).getByLabelText(strings.nameLabel.text), {
      target: { value: 'a'.repeat(MAX_PROFILE_NAME_LENGTH + 1) },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    await within(dialog).findByText(strings.addProblem.text);
    expect(within(dialog).getByRole('button', { name: strings.save.text })).toHaveProperty('disabled', false);
    const cancel = within(dialog).getByRole('button', { name: strings.cancel.text });
    expect(cancel).toHaveProperty('disabled', false);
    expect(harness.store.getSnapshot().profiles.map((p) => p.id)).toEqual([FOX.id, OWL.id]);
    fireEvent.click(cancel);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: strings.addTitle.text })).toBeNull());
  });

  it('deletes a profile only after a confirmation that names what is lost, and keeps it on cancel', async () => {
    const harness = await openCorner();
    openTab('family');
    const row = rowOf(OWL.id);
    fireEvent.click(within(row).getByRole('button', { name: strings.delete.text }));
    const confirm = await screen.findByRole('alertdialog', { name: strings.deleteTitle.text });
    expect(within(confirm).getByText(strings.deleteWhat.text)).toBeTruthy();
    expect(within(confirm).getByText('Ada')).toBeTruthy();
    fireEvent.click(within(confirm).getByRole('button', { name: strings.deleteKeep.text }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(harness.store.getSnapshot().profiles).toHaveLength(2);

    fireEvent.click(within(row).getByRole('button', { name: strings.delete.text }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: strings.deleteConfirm.text }),
    );
    await waitFor(() => expect(harness.store.getSnapshot().profiles.map((p) => p.id)).toEqual([FOX.id]));
    expect(harness.fake.calls).toContain(`documents.removeProfile ${OWL.id}`);
  });

  it('shows the next child after the player is deleted, and goes to first launch after the last', async () => {
    const harness = await openCorner();
    openTab('family');
    fireEvent.click(within(rowOf(FOX.id)).getByRole('button', { name: strings.delete.text }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: strings.deleteConfirm.text }),
    );
    await waitFor(() => expect(harness.store.getSnapshot().inView?.profileId).toBe(OWL.id));
    // Nobody is chosen for the player: the start screen asks who is playing.
    expect(harness.store.getSnapshot().activeProfile).toBeNull();

    fireEvent.click(within(rowOf(OWL.id)).getByRole('button', { name: strings.delete.text }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: strings.deleteConfirm.text }),
    );
    await waitFor(() => expect(harness.router.state.location.pathname).toBe('/'));
  }, 15_000);

  it('says so and keeps the profile when the deletion fails', async () => {
    const harness = await openCorner();
    openTab('family');
    harness.fake.failNext('write', 'profiles', new Error('disk full'));
    const row = rowOf(OWL.id);
    fireEvent.click(within(row).getByRole('button', { name: strings.delete.text }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: strings.deleteConfirm.text }),
    );
    await screen.findByText(strings.deleteProblem.text);
    expect(harness.store.getSnapshot().profiles).toHaveLength(2);
  });

  it('sets a PIN that is saved only as a hash, after rejecting a short one and a mismatch', async () => {
    const harness = await openCorner();
    openTab('app');
    fireEvent.click(screen.getByRole('button', { name: strings.setPin.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.setPin.text });
    const pin = within(dialog).getByLabelText(strings.newPin.text);
    const repeat = within(dialog).getByLabelText(strings.repeatPin.text);
    const save = within(dialog).getByRole('button', { name: strings.savePin.text });

    fireEvent.change(pin, { target: { value: '12' } });
    fireEvent.click(save);
    expect(await within(dialog).findByText(strings.pinInvalid.text)).toBeTruthy();
    fireEvent.change(pin, { target: { value: '1234' } });
    fireEvent.change(repeat, { target: { value: '1243' } });
    fireEvent.click(save);
    expect(await within(dialog).findByText(strings.pinMismatch.text)).toBeTruthy();
    fireEvent.change(repeat, { target: { value: '1234' } });
    fireEvent.click(save);

    await screen.findByText(strings.pinOn.text, {}, { timeout: 10_000 });
    const text = harness.fake.documents.get('app') ?? '';
    expect(text).not.toContain('1234');
    const record = appDocument.schema.parse(JSON.parse(text)).parentPin;
    if (record === null) throw new Error('No PIN saved.');
    expect(await verifyParentPin('1234', record)).toBe(true);
  }, 20_000);

  it('titles the PIN dialog "Change PIN" when a PIN is already set', async () => {
    const existingPin = await hashParentPin('1234');
    await renderShell('/parent', {
      documents: {
        ...savedProfiles([FOX], FOX.id),
        app: json({
          ...appDocument.defaults(),
          firstLaunchDone: true,
          lastActiveProfileId: FOX.id,
          parentPin: existingPin,
        }),
      },
    });
    await screen.findByRole('dialog', { name: gateStrings['title-parent-corner'].text });
    fireEvent.change(screen.getByLabelText(gateStrings.pinLabel.text), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: gateStrings.continue.text }));
    await screen.findByRole('heading', { level: 1, name: strings.title.text });
    openTab('app');

    fireEvent.click(screen.getByRole('button', { name: strings.changePin.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.changePin.text });
    expect(within(dialog).getByRole('heading', { name: strings.changePin.text })).toBeTruthy();
    expect(within(dialog).queryByText(strings.setPin.text)).toBeNull();
  }, 20_000);

  it('turns kiosk lock on through the window', async () => {
    const harness = await openCorner();
    openTab('app');
    fireEvent.click(screen.getByRole('switch', { name: strings.kiosk.text }));
    await waitFor(() => expect(harness.windowCalls).toContain('kiosk true'));
    expect(appDocument.schema.parse(saved(harness, 'app')).kioskLock).toBe(true);
  });

  it('toggles mute and automatically unmutes when testing voice or effects', async () => {
    const harness = await openCorner();
    openTab('settings');
    fireEvent.click(screen.getByRole('switch', { name: strings.muteSound.text }));
    await waitFor(() => expect(harness.store.getSnapshot().settings.muted).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: strings.playVoice.text }));
    await waitFor(() => expect(harness.store.getSnapshot().settings.muted).toBe(false));
    expect(harness.spoken()).toContain(strings.voiceSample.id);
  });

  it('recovers when hashing a new PIN fails instead of staying stuck on saving', async () => {
    await openCorner();
    openTab('app');
    const spy = vi
      .spyOn(globalThis.crypto.subtle, 'deriveBits')
      .mockRejectedValueOnce(new DOMException('failed', 'OperationError'));
    try {
      fireEvent.click(screen.getByRole('button', { name: strings.setPin.text }));
      const dialog = await screen.findByRole('dialog', { name: strings.setPin.text });
      fireEvent.change(within(dialog).getByLabelText(strings.newPin.text), { target: { value: '1234' } });
      fireEvent.change(within(dialog).getByLabelText(strings.repeatPin.text), { target: { value: '1234' } });
      fireEvent.click(within(dialog).getByRole('button', { name: strings.savePin.text }));
      await within(dialog).findByText(strings.pinSaveProblem.text);
      expect(within(dialog).getByRole('button', { name: strings.savePin.text })).toHaveProperty('disabled', false);
      expect(within(dialog).getByRole('button', { name: strings.cancel.text })).toHaveProperty('disabled', false);
    } finally {
      spy.mockRestore();
    }
  });

  it('says a child could not be opened, and still shows the others', async () => {
    const harness = await renderShell('/parent', {
      documents: savedProfiles([FOX, OWL], FOX.id),
      beforeStart: (fake) => {
        const read = fake.bridge.documents.read.bind(fake.bridge.documents);
        fake.bridge.documents.read = (asked) =>
          asked === documentNames.settings(FOX.id)
            ? Promise.reject(new BridgeError('io', 'permission denied'))
            : read(asked);
      },
    });
    await passGate();
    openTab('settings');

    expect(harness.store.getSnapshot().activeProfile).toBeNull();
    expect(alertText()).toContain(strings.profileNotOpened.text);
    await screen.findByText(strings.childUnreadable.text);
    expect(screen.getByRole('button', { name: strings.tryAgain.text })).toBeTruthy();
    expect(
      within(screen.getByRole('group', { name: strings.lookingAt.text })).getByRole('radio', { name: FOX_CHOICE }),
    ).toHaveProperty('checked', true);

    lookAt(OWL_CHOICE);
    await screen.findByRole('group', { name: strings.sessionLength.text });
    expect(harness.store.getSnapshot().activeProfile).toBeNull();
  });

  it('turns on strong contrast and shows it on the preview without changing the parent corner', async () => {
    const harness = await openCorner();
    openTab('settings');
    fireEvent.click(screen.getByRole('switch', { name: strings.highContrast.text }));
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).highContrast).toBe(true),
    );
    expect(screen.getByText(strings.previewText.text).dataset.contrast).toBe('high');
    expect(document.documentElement.hasAttribute('data-contrast')).toBe(false);
  });

  it('saves steady hands settings on desktop and hides pointer size on touch-only devices', async () => {
    const harness = await openCorner();
    openTab('settings');
    fireEvent.click(
      within(screen.getByRole('group', { name: strings.pointerSize.text })).getByRole('radio', {
        name: strings['pointer-biggest'].text,
      }),
    );
    fireEvent.click(screen.getByRole('switch', { name: strings.ignoreExtraClicks.text }));
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id)))).toMatchObject({
        pointerSize: 'biggest',
        ignoreExtraClicks: true,
      }),
    );
    cleanup();

    const touchOnly = describeDevice({
      host: 'ios',
      touchPrimary: true,
      anyFinePointer: false,
      screenShortSide: 820,
      typedOnKeys: false,
    });
    await openCorner({ traits: touchOnly });
    openTab('settings');
    expect(screen.queryByRole('group', { name: strings.pointerSize.text })).toBeNull();
    expect(screen.getByRole('switch', { name: strings.ignoreExtraClicks.text })).toBeTruthy();
  });

  it('hides a game in the child band, opens one from another band, and keeps the last game in an area open', async () => {
    const harness = await openCorner();
    openTab('settings');
    const wake = activityById('wake-the-meadow');
    const typing = activityById('typing-course');
    if (wake === undefined || typing === undefined) throw new Error('Expected activities missing.');
    const areaDetails = document.querySelector<HTMLDetailsElement>('details[data-games-area="computer-skills"]');
    if (areaDetails === null) throw new Error('Missing computer skills details.');
    areaDetails.open = true;

    fireEvent.click(within(areaDetails).getByRole('switch', { name: wake.title.text }));
    fireEvent.click(within(areaDetails).getByRole('switch', { name: typing.title.text }));
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id)))).toMatchObject({
        hiddenActivities: ['wake-the-meadow'],
        shownActivities: ['typing-course'],
      }),
    );

    // Open robot-painter and hide all but 1; trying to hide the last game keeps it open and offers to hide the place.
    const robotDetails = document.querySelector<HTMLDetailsElement>('details[data-games-area="robot-painter"]');
    if (robotDetails === null) throw new Error('Missing robot painter details.');
    robotDetails.open = true;
    const robotSwitches = within(robotDetails).getAllByRole('switch');
    const enabledOn = robotSwitches.filter((sw) => sw.getAttribute('aria-checked') === 'true');
    for (const sw of enabledOn.slice(0, -1)) fireEvent.click(sw);
    await waitFor(() => {
      const remaining = within(robotDetails)
        .getAllByRole('switch')
        .filter((sw) => sw.getAttribute('aria-checked') === 'true');
      expect(remaining).toHaveLength(1);
    });
    const lastSwitch = within(robotDetails)
      .getAllByRole('switch')
      .find((sw) => sw.getAttribute('aria-checked') === 'true');
    if (lastSwitch === undefined) throw new Error('Missing last open robot switch.');
    fireEvent.click(lastSwitch);
    const robotPlace = document.querySelector<HTMLElement>('[data-vis-place="robot-painter"]');
    if (robotPlace === null) throw new Error('Missing robot place card.');
    expect(within(robotPlace).getByRole('alert').textContent).toContain(strings.emptyPlacePrompt.text);
    expect(lastSwitch.getAttribute('aria-checked')).toBe('true');

    // Accepting the offer hides the whole place cleanly.
    fireEvent.click(
      within(robotPlace).getByRole('button', {
        name: `${strings.hidePlaceAction.text} ${homeStrings['place-robot-painter'].text}`,
      }),
    );
    await waitFor(() =>
      expect(
        settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).hiddenModules.places,
      ).toContain('robot-painter'),
    );
  });

  it('hides an early-learning group showing its games as hidden by the group, hides a Field guide topic, refuses hiding the last place, and searches by name', async () => {
    const harness = await openCorner();
    openTab('settings');

    // Hide the Letters group in Early learning: its games show "Hidden by Letters" and are disabled.
    const elDetails = document.querySelector<HTMLDetailsElement>('details[data-games-area="early-learning"]');
    if (elDetails === null) throw new Error('Missing early-learning details.');
    elDetails.open = true;
    const lettersGroup = document.querySelector<HTMLElement>('[data-vis-group="letters"]');
    if (lettersGroup === null) throw new Error('Missing letters group.');
    fireEvent.click(within(lettersGroup).getByRole('switch', { name: 'Letters' }));
    await waitFor(() =>
      expect(
        settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).hiddenModules.groups,
      ).toEqual(['letters']),
    );
    const lettersGames = lettersGroup.querySelector<HTMLDetailsElement>('details[data-games-group="letters"]');
    if (lettersGames === null) throw new Error('Missing letters games details.');
    lettersGames.open = true;
    const letterSounds = activityById('letter-sounds');
    if (letterSounds === undefined) throw new Error('Missing letter-sounds.');
    const letterSoundsSwitch = within(lettersGames).getByRole<HTMLButtonElement>('switch', {
      name: letterSounds.title.text,
    });
    expect(letterSoundsSwitch.disabled).toBe(true);
    expect(letterSoundsSwitch.getAttribute('aria-checked')).toBe('false');
    expect(lettersGames.textContent).toContain(`${strings.stateHiddenBy.text} Letters.`);

    // Hide a Field guide topic.
    const fgDetails = document.querySelector<HTMLDetailsElement>('details[data-games-place="field-guide"]');
    if (fgDetails === null) throw new Error('Missing field guide details.');
    fgDetails.open = true;
    fireEvent.click(within(fgDetails).getByRole('switch', { name: 'Anatomy' }));
    await waitFor(() =>
      expect(
        settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).hiddenModules.topics,
      ).toEqual(['anatomy']),
    );

    // Search by name filters to matching games and clear restores all places.
    const search = screen.getByLabelText(strings.visibilitySearch.text);
    fireEvent.change(search, { target: { value: 'fireflies' } });
    expect(screen.getByRole('switch', { name: 'Catch the fireflies' })).toBeTruthy();
    expect(document.querySelector('[data-vis-place="paint-studio"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: strings.visibilityClearSearch.text }));
    expect(document.querySelector('[data-vis-place="paint-studio"]')).not.toBeNull();

    // Hiding every place except one leaves the last place switch disabled.
    for (const place of [
      'paint-studio',
      'early-learning',
      'toy-desktop',
      'computer-skills',
      'robot-painter',
    ] as const) {
      const card = document.querySelector<HTMLElement>(`[data-vis-place="${place}"]`);
      if (card === null) throw new Error(`Missing place card ${place}.`);
      const placeSwitch = within(card).getAllByRole('switch')[0];
      if (placeSwitch !== undefined && placeSwitch.getAttribute('aria-checked') === 'true') {
        fireEvent.click(placeSwitch);
      }
    }
    await waitFor(() => {
      const fgCard = document.querySelector<HTMLElement>('[data-vis-place="field-guide"]');
      const fgSwitch = fgCard === null ? undefined : within(fgCard).getAllByRole<HTMLButtonElement>('switch')[0];
      expect(fgSwitch?.disabled).toBe(true);
      expect(fgCard?.textContent).toContain(strings.placeLastOpen.text);
    });
  });

  it('sets per-subject reach without affecting siblings and manages first shelf for ages 3 to 5', async () => {
    const harness = await openCorner();
    openTab('settings');

    // Reach defaults to Grow when ready, with one-line descriptions and no labels like gifted or behind.
    const reachSection = document.querySelector<HTMLElement>('[data-section="reach"]');
    if (reachSection === null) throw new Error('Missing reach section.');
    expect(reachSection.textContent).toContain(strings['reach-about-age'].text);
    expect(reachSection.textContent).toContain(strings['reach-about-grow'].text);
    expect(reachSection.textContent).toContain(strings['reach-about-ahead'].text);
    expect(reachSection.textContent).not.toMatch(/gifted|behind/i);

    const numbersGroup = within(reachSection).getByRole('group', { name: strings['reach-subject-numbers'].text });
    expect(within(numbersGroup).getByRole('radio', { name: strings['reach-mode-grow'].text })).toHaveProperty(
      'checked',
      true,
    );
    fireEvent.click(within(numbersGroup).getByRole('radio', { name: strings['reach-mode-ahead'].text }));
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).reach.numbers).toBe('ahead'),
    );
    // Sibling is untouched.
    expect(
      settingsDocument.schema.parse(saved(harness, documentNames.settings(OWL.id)) ?? settingsDocument.defaults()).reach
        .numbers,
    ).toBe('grow');

    // First shelf control appears for band-3-5 (FOX) and toggles firstShelf via Show everything.
    const showAll = screen.getByRole('switch', { name: strings.firstShelfShowEverything.text });
    // FOX started with settingsDocument.defaults() (firstShelf: false -> Show everything ON).
    expect(showAll.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(showAll);
    await waitFor(() =>
      expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(FOX.id))).firstShelf).toBe(true),
    );

    // Older band (OWL, band-6-8) does not show First shelf.
    lookAt(OWL_CHOICE);
    await waitFor(() => expect(harness.store.getSnapshot().inView?.profileId).toBe(OWL.id));
    expect(screen.queryByRole('switch', { name: strings.firstShelfShowEverything.text })).toBeNull();

    // Adding a new band-3-5 child in Family tab defaults firstShelf to true.
    openTab('family');
    fireEvent.click(screen.getByRole('button', { name: strings.addChild.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.addTitle.text });
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    const dialogShowAll = within(dialog).getByRole('switch', { name: strings.firstShelfShowEverything.text });
    expect(dialogShowAll.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(harness.store.getSnapshot().profiles).toHaveLength(3));
    const added = harness.store.getSnapshot().profiles[2];
    if (added === undefined) throw new Error('Expected newly added child.');
    await harness.store.flush();
    expect(settingsDocument.schema.parse(saved(harness, documentNames.settings(added.id))).firstShelf).toBe(true);
  });

  it('keeps one game open on read when changing age would leave an area empty, tells the parent before saving, and keeps saved choices', async () => {
    const mid = { ...OWL, id: 'p-mid', band: 'band-6-8' as const };
    const hidden = ['robot-free-draw', 'robot-first-steps', 'robot-events', 'robot-new-pictures'];
    const harness = await openCorner({
      documents: {
        ...savedProfiles([FOX, mid], FOX.id),
        [documentNames.settings('p-mid')]: json({
          ...settingsDocument.defaults(),
          hiddenActivities: hidden,
          shownActivities: [],
        }),
      },
    });
    openTab('family');
    fireEvent.click(within(rowOf('p-mid')).getByRole('button', { name: strings.edit.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.editTitle.text });
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));

    const patterns = activityById('robot-patterns');
    if (patterns === undefined) throw new Error('Missing robot-patterns');
    await within(dialog).findByText(new RegExp(patterns.title.text));

    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: strings.editTitle.text })).toBeNull());

    // Saved choices stay untouched so changing the band back restores them.
    await harness.store.flush();
    const updatedSettings = settingsDocument.schema.parse(saved(harness, documentNames.settings('p-mid')));
    expect(updatedSettings.hiddenActivities).toEqual(hidden.toSorted());

    // In What this child sees, the non-hidden restored game appears as ON; clicking it offers to hide the place instead of emptying it.
    openTab('settings');
    lookAt(OWL_CHOICE);
    await waitFor(() => expect(harness.store.getSnapshot().inView?.profileId).toBe('p-mid'));
    const robotDetails = document.querySelector<HTMLDetailsElement>('details[data-games-area="robot-painter"]');
    if (robotDetails === null) throw new Error('Missing robot painter details.');
    robotDetails.open = true;
    const patternsSwitch = within(robotDetails).getByRole('switch', { name: patterns.title.text });
    expect(patternsSwitch.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(patternsSwitch);
    expect(patternsSwitch.getAttribute('aria-checked')).toBe('true');
    const robotPlace = document.querySelector<HTMLElement>('[data-vis-place="robot-painter"]');
    expect(robotPlace?.textContent).toContain(strings.emptyPlacePrompt.text);

    // Skills practiced includes the restored game under "not tried yet".
    openTab('skills');
    const notTried = await screen.findByText(strings.notTriedYet.text);
    const details = notTried.closest('details');
    if (details === null) throw new Error('Missing not tried yet details.');
    details.open = true;
    expect(within(details).getByText(patterns.title.text)).toBeTruthy();
  });

  it('switches band and survives restart with open games even when settings writes fail, and reports profile write failures', async () => {
    const mid = { ...OWL, id: 'p-mid', band: 'band-6-8' as const };
    const hidden = allActivityModules
      .map((m) => m.definition)
      .filter((d) => (d.area === 'robot-painter' || d.area === 'toy-desktop') && d.bands.includes('band-3-5'))
      .map((d) => d.id)
      .toSorted();
    expect(hidden.length).toBeGreaterThanOrEqual(9);
    const settingsName = documentNames.settings('p-mid');
    const harness = await openCorner({
      documents: {
        ...savedProfiles([FOX, mid], FOX.id),
        [settingsName]: json({
          ...settingsDocument.defaults(),
          hiddenActivities: hidden,
          shownActivities: [],
        }),
      },
    });
    const originalWrite = harness.fake.bridge.documents.write.bind(harness.fake.bridge.documents);
    harness.fake.bridge.documents.write = async (name, text) => {
      if (name === settingsName) throw new BridgeError('io', 'disk full');
      return originalWrite(name, text);
    };

    openTab('family');
    fireEvent.click(within(rowOf('p-mid')).getByRole('button', { name: strings.edit.text }));
    const dialog = await screen.findByRole('dialog', { name: strings.editTitle.text });
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-3-5'].text) }));
    fireEvent.click(within(dialog).getByRole('button', { name: strings.save.text }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: strings.editTitle.text })).toBeNull());
    await harness.store.flush();
    expect(harness.store.getSnapshot().profiles.find((p) => p.id === 'p-mid')?.band).toBe('band-3-5');

    // Restart from disk: band persisted and saved hidden choices stayed untouched.
    cleanup();
    harness.fake.bridge.documents.write = originalWrite;
    const restarted = await openCorner({
      documents: Object.fromEntries(harness.fake.documents.entries()),
    });
    expect(restarted.store.getSnapshot().profiles.find((p) => p.id === 'p-mid')?.band).toBe('band-3-5');
    const afterSettings = settingsDocument.schema.parse(saved(restarted, settingsName));
    expect(afterSettings.hiddenActivities).toEqual(hidden);

    // When the profile list write fails, the normal save warning reports it.
    restarted.fake.failNext('write', documentNames.profiles, new BridgeError('io', 'disk full'));
    openTab('family');
    fireEvent.click(within(rowOf('p-mid')).getByRole('button', { name: strings.edit.text }));
    const failDialog = await screen.findByRole('dialog', { name: strings.editTitle.text });
    fireEvent.click(within(failDialog).getByRole('radio', { name: new RegExp(profileStrings['band-band-9-12'].text) }));
    fireEvent.click(within(failDialog).getByRole('button', { name: strings.save.text }));
    await waitFor(() => expect(alertText()).toContain(strings.saveProblem.text));
  });
});

const notices = () => within(screen.getByRole('region', { name: strings.notices.text }));

describe('licenses and credits', () => {
  it('loads the notices the build ships only when the adult asks, and shows them', async () => {
    const requested: string[] = [];
    vi.stubGlobal('fetch', async (url: URL) => {
      requested.push(url.pathname);
      return new Response('react 19.3.1 (MIT)\nPermission is hereby granted');
    });
    await openCorner();
    openTab('app');
    expect(requested).toEqual([]);
    fireEvent.click(notices().getByRole('button', { name: strings.showNotices.text }));
    await notices().findByText(/Permission is hereby granted/);
    expect(requested).toEqual(['/third-party-notices.txt']);
  });

  it.each([
    ['a missing file', async () => new Response('', { status: 404 })],
    ['a failed read', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('says so when the notices cannot be loaded: %s', async (_label, answer) => {
    vi.stubGlobal('fetch', answer);
    await openCorner();
    openTab('app');
    fireEvent.click(notices().getByRole('button', { name: strings.showNotices.text }));
    await waitFor(() => expect(notices().getByRole('alert').textContent).toBe(strings.noticesProblem.text));
    expect(notices().getByRole('button', { name: strings.showNotices.text })).toHaveProperty('disabled', false);
  });
});
