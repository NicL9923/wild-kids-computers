import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { AVATAR_IDS } from '../../components/ui/avatars.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { PROFILE_COLOR_IDS } from '../../components/ui/profileColors.ts';
import { ProfileColorMark } from '../../components/ui/ProfileColorMark.tsx';
import { Switch } from '../../components/ui/Switch.tsx';
import { TextField } from '../../components/ui/TextField.tsx';
import { useReturnFocus } from '../../components/ui/useReturnFocus.ts';
import { ensureVisibleForBand } from '../../core/activityKit/visibility.ts';
import { type Band } from '../../core/bands.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { MAX_PROFILE_NAME_LENGTH, MAX_PROFILES, type Profile, type Settings } from '../../core/storage/schemas.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { ChoiceGroup, type ChoiceOption } from '../profiles/ChoiceGroup.tsx';
import { avatarOptions, bandName, bandOptions, colorOptions } from '../profiles/profileChoices.tsx';
import { profileCues, samePair, suggestedPair } from '../profiles/profileIdentity.ts';
import { useProfiles, useSessionStore } from '../session/sessionHooks.ts';
import type { NewProfile } from '../session/sessionStore.ts';
import { strings } from './strings.ts';

/** Use the same picture and accessible name here and on the child's selection screen. */
export function profileOption(profile: Profile, profiles: readonly Profile[]): ChoiceOption<string> {
  const { animal, markLabel, number, label } = profileCues(profile, profiles);
  return {
    value: profile.id,
    label: profile.name ?? t(animal),
    accessibleLabel: label,
    picture: (
      <span className='wk-parent-badge'>
        <Avatar
          avatarId={profile.avatarId}
          label={profile.name === undefined ? undefined : t(animal)}
          size='calc(var(--wk-target-min) * 1.5)'
        />
        <ProfileColorMark colorId={profile.colorId} label={markLabel} />
        {number !== null && <span>{t(number)}</span>}
      </span>
    ),
  };
}

export function ProfileBadge({ profile }: { profile: Profile }) {
  const { profiles } = useProfiles();
  const { picture, label } = profileOption(profile, profiles);
  return (
    <span className='wk-parent-badge'>
      {picture}
      <span className='wk-parent-badge-name'>{label}</span>
    </span>
  );
}

/** `adopt` adds a child under an id that already has pictures. */
type Editing = { kind: 'add' } | { kind: 'edit'; profile: Profile } | { kind: 'adopt'; profileId: string };

/** Every child's profile: add one, change one, or delete one after a confirmation. */
export function ProfilesSection() {
  const { profiles } = useProfiles();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const full = profiles.length >= MAX_PROFILES;

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.children)}</h2>
      <p className='wk-parent-about'>{t(strings.childrenAbout)}</p>
      <ul className='wk-parent-profiles'>
        {profiles.map((profile) => (
          <li key={profile.id} className='wk-parent-profile' data-profile={profile.id}>
            <ProfileBadge profile={profile} />
            <span className='wk-parent-profile-band'>{t(bandName(profile.band))}</span>
            <span className='wk-parent-profile-actions'>
              <Button
                icon={<Pencil className='wk-lucide' aria-hidden='true' />}
                onClick={() => setEditing({ kind: 'edit', profile })}
              >
                {t(strings.edit)}
              </Button>
              {/* Quiet here; the confirmation carries the danger color. */}
              <Button icon={<Trash2 className='wk-lucide' aria-hidden='true' />} onClick={() => setDeleting(profile)}>
                {t(strings.delete)}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <div className='wk-parent-row'>
        <Button
          ref={addButtonRef}
          variant='primary'
          disabled={full}
          icon={<Plus className='wk-lucide' aria-hidden='true' />}
          onClick={() => setEditing({ kind: 'add' })}
        >
          {t(strings.addChild)}
        </Button>
        {full && <p className='wk-parent-about'>{t(strings.profilesFull)}</p>}
      </div>
      {editing !== null && <ProfileEditor editing={editing} onDone={() => setEditing(null)} />}
      {deleting !== null && (
        <DeleteProfile profile={deleting} afterDeleteFocus={addButtonRef} onDone={() => setDeleting(null)} />
      )}
    </section>
  );
}

const TITLES = { add: strings.addTitle, edit: strings.editTitle, adopt: strings.adoptTitle } as const;

/** The id among `ids` equal to a saved value, or null for an id this build does not know. */
function known<T extends string>(ids: readonly T[], value: string): T | null {
  return ids.find((id) => id === value) ?? null;
}

export function ProfileEditor({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const { profiles, createProfile } = useProfiles();
  const store = useSessionStore();
  const original = editing.kind === 'edit' ? editing.profile : undefined;
  const [pair, setPair] = useState<Pick<Profile, 'avatarId' | 'colorId'>>(() => original ?? suggestedPair(profiles));
  const { avatarId, colorId } = pair;
  const [band, setBand] = useState<Band | null>(() => original?.band ?? null);
  const [showEverything, setShowEverything] = useState(false);
  const [missingBand, setMissingBand] = useState(false);
  const [name, setName] = useState(original?.name ?? '');
  const duplicate = profiles.some((p) => p.id !== original?.id && samePair(p, pair));
  // An older pair can already match. Keep name and age edits available without forcing a change.
  const newDuplicate = duplicate && (original === undefined || !samePair(original, pair));
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editingSettings, setEditingSettings] = useState<Settings | null>(null);
  const allDefinitions = useMemo(() => allActivityModules.map((module) => module.definition), []);
  const originalId = original?.id ?? null;

  useEffect(() => {
    if (originalId === null) return;
    let cancelled = false;
    async function load() {
      if (originalId === null) return;
      const loaded = await store.readSettingsFor(originalId);
      if (!cancelled) setEditingSettings(loaded);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [originalId, store]);

  const restoredGames = useMemo(() => {
    if (original === undefined || editingSettings === null || band === null || band === original.band) return [];
    return ensureVisibleForBand(allDefinitions, band, editingSettings).restored;
  }, [allDefinitions, band, editingSettings, original]);
  const restoredNote =
    restoredGames.length === 0
      ? null
      : `${t(strings.bandRestoresGames)} ${restoredGames.map((activity) => t(activity.title)).join(', ')}.`;

  /** A new child is added only once the list that names them is saved, so the dialog waits for it. */
  const save = async () => {
    if (busyRef.current) return;
    if (band === null) {
      setMissingBand(true);
      return;
    }
    const trimmed = name.trim();
    const profile: NewProfile =
      trimmed === '' ? { avatarId, colorId, band } : { avatarId, colorId, band, name: trimmed };
    if (editing.kind === 'edit') {
      // Pass a function so clearing an optional name removes it instead of merging with the old one.
      store.updateProfile(editing.profile.id, () => profile);
      onDone();
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const created = await (editing.kind === 'adopt'
        ? store.adoptProfile(editing.profileId, profile)
        : createProfile(profile));
      if (!created.ok) {
        setFailed(true);
        return;
      }
      if (editing.kind === 'add' && profile.band === 'band-3-5' && !showEverything) {
        store.updateSettingsFor(created.value.id, { firstShelf: true });
      }
      onDone();
    } catch {
      setFailed(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onDone();
      }}
      title={t(TITLES[editing.kind])}
      closeLabel={t(strings.close)}
      actions={
        <>
          <p role='alert' className='wk-parent-problem-text'>
            {duplicate
              ? t(strings.duplicatePair)
              : missingBand
                ? t(strings.bandRequired)
                : failed
                  ? t(
                      editing.kind === 'adopt'
                        ? strings.adoptProblem
                        : editing.kind === 'edit'
                          ? strings.saveProblem
                          : strings.addProblem,
                    )
                  : ''}
          </p>
          <Button disabled={busy} onClick={onDone}>
            {t(strings.cancel)}
          </Button>
          <Button variant='primary' disabled={busy || newDuplicate} onClick={() => void save()}>
            {t(strings.save)}
          </Button>
        </>
      }
    >
      <div className='wk-parent-editor'>
        <ChoiceGroup
          legend={t(strings.bandLabel)}
          layout='cards'
          labels='always'
          options={bandOptions()}
          value={band}
          onValueChange={(next) => {
            setBand(next);
            setMissingBand(false);
          }}
        />
        {restoredNote !== null && <output className='wk-parent-about'>{restoredNote}</output>}
        {editing.kind === 'add' && band === 'band-3-5' && (
          <Switch
            label={t(strings.firstShelfShowEverything)}
            description={t(strings.firstShelfShowEverythingAbout)}
            checked={showEverything}
            onCheckedChange={setShowEverything}
          />
        )}
        <ChoiceGroup
          legend={t(strings.avatarLabel)}
          layout='pictures'
          labels='always'
          options={avatarOptions('calc(var(--wk-target-min) * 1.5)')}
          value={known(AVATAR_IDS, avatarId)}
          onValueChange={(id) => setPair({ avatarId: id, colorId })}
        />
        <ChoiceGroup
          legend={t(strings.colorLabel)}
          layout='pictures'
          labels='always'
          options={colorOptions()}
          value={known(PROFILE_COLOR_IDS, colorId)}
          onValueChange={(id) => setPair({ avatarId, colorId: id })}
        />
        <TextField
          label={t(strings.nameLabel)}
          hint={t(strings.nameHint)}
          value={name}
          disabled={busy}
          maxLength={MAX_PROFILE_NAME_LENGTH}
          autoComplete='off'
          autoCorrect='off'
          spellCheck={false}
          onChange={(event) => setName(event.currentTarget.value)}
        />
      </div>
    </Dialog>
  );
}

/**
 * Asks before deleting, and names what goes with the profile. Focus starts on "Keep profile", so
 * Enter by habit keeps it. The dialog stays open until the deletion finishes or fails.
 */
function DeleteProfile({
  profile,
  afterDeleteFocus,
  onDone,
}: {
  profile: Profile;
  afterDeleteFocus: RefObject<HTMLButtonElement | null>;
  onDone: () => void;
}) {
  const { deleteProfile } = useProfiles();
  const returnFocus = useReturnFocus();
  const deleted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    const result = await deleteProfile(profile.id);
    setBusy(false);
    if (!result.ok) {
      setFailed(true);
      return;
    }
    deleted.current = true;
    onDone();
    // Move focus explicitly because the deleted row's button is gone from the DOM.
    queueMicrotask(() => {
      const target = afterDeleteFocus.current;
      if (target !== null && target.isConnected && !target.disabled) target.focus();
    });
  };

  return (
    <AlertDialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onDone();
      }}
    >
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className='wk-dialog-scrim' />
        <AlertDialogPrimitive.Content
          className='wk-dialog'
          data-band='band-9-12'
          data-text-size='standard'
          data-letter-spacing='standard'
          {...returnFocus}
          onCloseAutoFocus={(event) => {
            if (deleted.current) {
              const target = afterDeleteFocus.current;
              if (target !== null && target.isConnected && !target.disabled) {
                event.preventDefault();
                target.focus();
                return;
              }
            }
            returnFocus.onCloseAutoFocus(event);
          }}
        >
          <AlertDialogPrimitive.Title className='wk-dialog-title'>{t(strings.deleteTitle)}</AlertDialogPrimitive.Title>
          <ProfileBadge profile={profile} />
          <AlertDialogPrimitive.Description className='wk-dialog-description'>
            {t(strings.deleteWhat)}
          </AlertDialogPrimitive.Description>
          <p role='alert' className='wk-parent-problem-text'>
            {failed ? t(strings.deleteProblem) : ''}
          </p>
          <div className='wk-dialog-actions'>
            <AlertDialogPrimitive.Cancel className='wk-button' data-variant='secondary' disabled={busy}>
              {t(strings.deleteKeep)}
            </AlertDialogPrimitive.Cancel>
            <Button variant='danger' disabled={busy} onClick={() => void confirm()}>
              {t(strings.deleteConfirm)}
            </Button>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
