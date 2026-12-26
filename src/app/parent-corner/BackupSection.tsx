import { Archive, ArchiveRestore } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { isBridgeError } from '../../core/platform/bridge.ts';
import { BackupError, inspectBackup, type BackupContents, type RestoreResult } from '../../core/storage/backup.ts';
import { MAX_PROFILES, type Profile } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { samePair } from '../profiles/profileIdentity.ts';
import { useProfiles, useSessionStore } from '../session/sessionHooks.ts';
import { useShellPlatform } from '../shell/shellPlatform.tsx';
import { formatDate } from './dates.ts';
import { ProfileBadge, profileOption } from './ProfilesSection.tsx';
import { SmallProfilePictures } from './SmallProfilePictures.tsx';
import { strings } from './strings.ts';

/** The words for a file that cannot be restored. Nothing was written when one of these shows. */
function restoreProblem(error: unknown): string {
  if (error instanceof BackupError) {
    return t(
      {
        'not-a-backup': strings.restoreNotBackup,
        damaged: strings.restoreDamaged,
        newer: strings.restoreNewer,
        'too-large': strings.restoreTooLarge,
      }[error.problem],
    );
  }
  return t(isBridgeError(error) && error.code === 'too-large' ? strings.restoreTooLarge : strings.restoreUnreadable);
}

function backupProblem(error: unknown): string {
  if (isBridgeError(error) && error.code === 'too-large') return t(strings.backupTooLarge);
  if (isBridgeError(error) && error.code === 'storage-full') return t(strings.backupFull);
  return t(strings.backupProblem);
}

/** What a finished restore tells the adult: what was added, and what was not and why. */
function outcome({ added, skipped, failed }: RestoreResult): string[] {
  const lines: string[] = [];
  if (failed !== null) {
    lines.push(t(failed.code === 'storage-full' ? strings.restoreStorageFull : strings.restoreStopped));
    lines.push(t(added.length === 0 ? strings.restoreNothing : strings.restorePartial));
  }
  if (skipped > 0) lines.push(t(strings.restoreSkipped));
  return lines;
}

interface Found {
  readonly bytes: Uint8Array;
  readonly contents: BackupContents;
}

/** Makes a backup of the whole family, and restores one next to the children already here. */
export function BackupSection() {
  const store = useSessionStore();
  const platform = useShellPlatform();
  const headingId = useId();
  const op = useRef<'idle' | 'making' | 'checking' | 'restoring'>('idle');
  const checkSeq = useRef(0);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState<readonly string[]>([]);
  const [problem, setProblem] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [added, setAdded] = useState<readonly Profile[]>([]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      checkSeq.current += 1;
      op.current = 'idle';
    };
  }, []);

  const begin = (kind: 'making' | 'restoring', working: string): boolean => {
    if (op.current !== 'idle') return false;
    op.current = kind;
    setBusy(true);
    setChecking(false);
    setStatus(working);
    setNotes([]);
    setProblem('');
    setAdded([]);
    return true;
  };
  const end = () => {
    op.current = 'idle';
    if (mounted.current) {
      setBusy(false);
      setChecking(false);
    }
  };

  const cancelCheck = () => {
    if (op.current !== 'checking') return;
    checkSeq.current += 1;
    op.current = 'idle';
    setBusy(false);
    setChecking(false);
    setStatus('');
  };

  const makeBackup = async () => {
    if (!begin('making', t(strings.makingBackup))) return;
    try {
      const { appVersion } = await platform.info();
      const made = await store.createBackup(appVersion);
      if (!made.ok) throw made.error;
      const { bytes, fileStem, leftOut, unsavedChanges } = made.value;
      const result = await platform.backup.save(bytes, fileStem);
      if (!mounted.current) return;
      setStatus(t(result === 'saved' ? strings.backupSaved : strings.saveCancelled));
      if (result === 'saved') {
        setNotes([
          ...(leftOut > 0 ? [`${t(strings.backupLeftOut)} ${t(strings.backupLeftOutCount)} ${String(leftOut)}`] : []),
          ...(unsavedChanges ? [t(strings.backupUnsaved)] : []),
        ]);
      }
    } catch (error) {
      if (!mounted.current) return;
      setStatus('');
      setProblem(backupProblem(error));
    } finally {
      end();
    }
  };

  /** Opens the file chooser at once: a browser only shows it straight from the tap. */
  const chooseBackup = () => {
    if (op.current === 'making' || op.current === 'restoring') return;
    const turn = checkSeq.current + 1;
    checkSeq.current = turn;
    const opening = platform.backup.open();
    op.current = 'checking';
    setBusy(true);
    setChecking(true);
    setFound(null);
    setStatus(t(strings.restoreReading));
    setNotes([]);
    setProblem('');
    setAdded([]);
    void (async () => {
      try {
        const bytes = await opening;
        if (!mounted.current || checkSeq.current !== turn) return;
        if (bytes === null) {
          setStatus(t(strings.restoreCancelled));
          return;
        }
        const contents = await inspectBackup(bytes);
        if (!mounted.current || checkSeq.current !== turn) return;
        setFound({ bytes, contents });
        setStatus('');
      } catch (error) {
        if (!mounted.current || checkSeq.current !== turn) return;
        setStatus('');
        setProblem(restoreProblem(error));
      } finally {
        if (checkSeq.current === turn) end();
      }
    })();
  };

  const restore = async (bytes: Uint8Array) => {
    if (!begin('restoring', t(strings.restoreWorking))) return;
    try {
      const result = await store.restoreBackup(bytes);
      if (!mounted.current) return;
      setAdded(result.added);
      setStatus(result.added.length > 0 ? t(strings.restoreDone) : '');
      setNotes(outcome(result));
    } catch (error) {
      if (!mounted.current) return;
      setStatus('');
      setProblem(restoreProblem(error));
    } finally {
      if (mounted.current) setFound(null);
      end();
    }
  };

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.backup)}</h2>
      <p className='wk-parent-about'>{t(strings.backupAbout)}</p>
      <p>{t(strings.backupPrivate)}</p>
      <div className='wk-parent-row'>
        <Button
          variant='primary'
          icon={<Archive className='wk-lucide' aria-hidden='true' />}
          disabled={busy}
          onClick={() => void makeBackup()}
        >
          {t(strings.makeBackup)}
        </Button>
        <Button
          icon={<ArchiveRestore className='wk-lucide' aria-hidden='true' />}
          disabled={busy && !checking}
          onClick={chooseBackup}
        >
          {t(strings.restore)}
        </Button>
        {checking && <Button onClick={cancelCheck}>{t(strings.cancel)}</Button>}
      </div>
      <output className='wk-parent-report'>
        {status}
        {added.length > 0 && (
          <span className='wk-parent-row'>
            {added.map((profile) => (
              <ProfileBadge key={profile.id} profile={profile} />
            ))}
          </span>
        )}
      </output>
      <div role='alert' className='wk-parent-problem-detail wk-parent-alerts'>
        {[...(problem === '' ? [] : [problem]), ...notes].map((line) => (
          <p key={line} className='wk-parent-problem-text'>
            {line}
          </p>
        ))}
      </div>
      {found !== null && (
        <RestoreDialog
          contents={found.contents}
          busy={busy}
          onCancel={() => setFound(null)}
          onRestore={() => void restore(found.bytes)}
        />
      )}
    </section>
  );
}

/** Says what is in the file, and what restoring it will do, before anything is written. */
function RestoreDialog({
  contents,
  busy,
  onCancel,
  onRestore,
}: {
  contents: BackupContents;
  busy: boolean;
  onCancel: () => void;
  onRestore: () => void;
}) {
  const { profiles } = useProfiles();
  const inFile = contents.children.map((child) => child.profile);
  const room = MAX_PROFILES - profiles.length;
  const twin = inFile.some((child) => profiles.some((here) => samePair(here, child)));
  const warnings = [
    ...(twin ? [strings.restoreTwin] : []),
    ...(inFile.length === 0 ? [strings.restoreEmpty] : []),
    ...(inFile.length > 0 && room <= 0 ? [strings.restoreNoRoom] : []),
    ...(room > 0 && inFile.length > room ? [strings.restoreSomeFit] : []),
  ];

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
      title={t(strings.restoreTitle)}
      description={t(strings.restoreAbout)}
      closeLabel={t(strings.close)}
      actions={
        <>
          <Button disabled={busy} onClick={onCancel}>
            {t(strings.cancel)}
          </Button>
          <Button variant='primary' disabled={busy || inFile.length === 0 || room <= 0} onClick={onRestore}>
            {t(busy ? strings.restoreWorking : strings.restoreAdd)}
          </Button>
        </>
      }
    >
      <p>
        {t(strings.restoreMade)} {formatDate(contents.createdAt)}
      </p>
      <ul className='wk-parent-profiles'>
        {contents.children.map(({ profile, pictures, works }) => (
          <li key={profile.id} className='wk-parent-restore-child'>
            <span className='wk-parent-badge'>
              <SmallProfilePictures profile={profile} profiles={inFile} />
              <span className='wk-parent-badge-name'>{profileOption(profile, inFile).label}</span>
            </span>
            <span className='wk-parent-about'>
              {t(strings.orphanCount)} {pictures}
              {works > 0 ? ` · ${t(strings.orphanWorksCount)} ${works}` : ''}
            </span>
          </li>
        ))}
      </ul>
      {warnings.map((warning) => (
        <p key={warning.id} className='wk-parent-problem-text'>
          {t(warning)}
        </p>
      ))}
    </Dialog>
  );
}
