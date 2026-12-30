import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { createScope } from '../../../core/activityKit/scope.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { compareWorkSummaries, type WorkSummary } from '../../../core/platform/bridge.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { ProfileWorks } from '../../../app/session/sessionStore.ts';
import { TrashUndo, type TrashOffer } from '../gallery/trashUndo.ts';
import { WorkThumbnail } from '../gallery/WorkThumbnail.tsx';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import type { WorkCopyResult, WorkRestoreResult, WorkTrashResult } from '../works/workDraftController.ts';
import { strings } from './strings.ts';

const UNDO_DELETE_MS = 12_000;

function includeWork(current: readonly WorkSummary[], added: WorkSummary): WorkSummary[] {
  return [...current.filter((item) => item.id !== added.id), added].toSorted(compareWorkSummaries);
}

/** Overlay listing saved moving pictures with open, copy, and undoable delete. */
export function MovingLibraryDialog({
  works,
  currentId,
  onOpen,
  onCopy,
  onTrash,
  onRestore,
  onNew,
  onFromGallery,
  onClose,
  say,
}: {
  works: ProfileWorks;
  currentId: string | null;
  onOpen: (id: string) => void;
  onCopy: (id: string, destinationId: string) => Promise<WorkCopyResult>;
  onTrash: (id: string, deletionId: string) => Promise<WorkTrashResult>;
  onRestore: (id: string) => Promise<WorkRestoreResult>;
  onNew?: (() => void) | undefined;
  onFromGallery?: (() => void) | undefined;
  onClose: () => void;
  say: (handle: SpokenHandle) => void;
}) {
  const [items, setItems] = useState<readonly WorkSummary[] | null>(null);
  const [trashed, setTrashed] = useState<ReadonlySet<string>>(new Set());
  const [errorLine, setErrorLine] = useState<SpokenHandle | null>(null);
  const [offer, setOffer] = useState<TrashOffer | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const pending = useRef(new Set<string>());
  const undo = useRef<TrashUndo | null>(null);
  const mounted = useRef(true);
  const onRestoreRef = useRef(onRestore);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onRestoreRef.current = onRestore;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    mounted.current = true;
    const scope = createScope(kitScheduler);
    const trashUndo = new TrashUndo({
      scope,
      undoMs: UNDO_DELETE_MS,
      purge: (id, deletionId) => void works.purge('movie', id, deletionId),
      onChange: setOffer,
      restore: async (id) => {
        setErrorLine(null);
        const restored = await onRestoreRef.current(id);
        if (scope.disposed) return false;
        if (!restored.ok) {
          setErrorLine(strings.actionFailed);
          say(strings.actionFailed);
          return false;
        }
        setItems((current) => includeWork(current ?? [], restored.value));
        setTrashed((current) => new Set([...current].filter((item) => item !== id)));
        say(strings.bringBack);
        return true;
      },
    });
    undo.current = trashUndo;
    void (async () => {
      const [saved, trash] = await Promise.all([works.list('movie', 'saved'), works.list('movie', 'trash')]);
      if (scope.disposed) return;
      if (!saved.ok || !trash.ok) {
        setErrorLine(strings.loadFailed);
        setItems([]);
        say(strings.loadFailed);
        return;
      }
      setItems(saved.value.items);
      for (const entry of trash.value.items) trashUndo.trashed(entry.id, false, entry.deletionId);
      if (saved.value.items.length === 0) say(strings.noMovies);
    })();
    return () => {
      mounted.current = false;
      trashUndo.close();
      scope.dispose();
    };
  }, [works, say]);

  useEffect(() => {
    if (offer !== null && !offer.restoring) {
      undo.current?.visible(offer);
    }
  }, [offer]);

  const copyWork = async (id: string): Promise<void> => {
    if (pending.current.has(id)) return;
    pending.current.add(id);
    setBusy(new Set(pending.current));
    setErrorLine(null);
    try {
      const result = await onCopy(id, newPictureId());
      if (!mounted.current) return;
      if (!result.ok) {
        if (result.reason === 'save-failed') {
          onCloseRef.current();
          return;
        }
        setErrorLine(strings.actionFailed);
        say(strings.actionFailed);
        return;
      }
      setItems((current) => includeWork(current ?? [], result.value));
      say(strings.copyMovie);
    } finally {
      pending.current.delete(id);
      if (mounted.current) setBusy(new Set(pending.current));
    }
  };

  const trashWork = async (id: string, focus: boolean): Promise<void> => {
    if (pending.current.has(id)) return;
    pending.current.add(id);
    setBusy(new Set(pending.current));
    setErrorLine(null);
    try {
      const deletionId = newPictureId();
      const result = await onTrash(id, deletionId);
      if (!mounted.current) return;
      if (!result.ok) {
        if (result.reason === 'save-failed') {
          onCloseRef.current();
          return;
        }
        setErrorLine(strings.actionFailed);
        say(strings.actionFailed);
        return;
      }
      undo.current?.trashed(id, focus, deletionId);
      setTrashed((current) => new Set(current).add(id));
      say(strings.movieGone);
    } finally {
      pending.current.delete(id);
      if (mounted.current) setBusy(new Set(pending.current));
    }
  };

  const visible = items === null ? null : items.filter((item) => !trashed.has(item.id));
  const activeLine = errorLine ?? (visible !== null && visible.length === 0 ? strings.noMovies : strings.library);

  return (
    <PickerPanel title={t(strings.library)} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-moving-dialog-body'>
        {(onNew !== undefined || onFromGallery !== undefined) && (
          <div className='wk-moving-library-extras'>
            {onNew !== undefined && (
              <StudioButton
                className='wk-moving-confirm-btn'
                label={t(strings.newMovie)}
                picture={<Glyph name='paper' />}
                onClick={() => {
                  onClose();
                  onNew();
                }}
              />
            )}
            {onFromGallery !== undefined && (
              <StudioButton
                className='wk-moving-confirm-btn'
                label={t(strings.fromGallery)}
                picture={<EmojiPicture id='picture' />}
                onClick={onFromGallery}
              />
            )}
          </div>
        )}
        {offer !== null && (
          <output className='wk-paint-undo-delete'>
            <span className='wk-reading-text'>{t(strings.movieGone)}</span>
            <button
              type='button'
              className='wk-button'
              data-variant='primary'
              disabled={offer.restoring}
              onClick={() => void undo.current?.bringBack(offer)}
            >
              <InterfaceIcon name='undo' />
              <span className='wk-reading-text'>{t(strings.bringBack)}</span>
            </button>
          </output>
        )}
        {errorLine !== null && <output className='wk-paint-problem'>{t(errorLine)}</output>}
        {visible !== null && visible.length === 0 && (
          <div className='wk-paint-empty'>
            <EmojiPicture id='picture' />
            <p className='wk-reading-text'>{t(strings.noMovies)}</p>
          </div>
        )}
        {visible !== null && visible.length > 0 && (
          <ul className='wk-paint-gallery-grid' aria-label={t(strings.library)}>
            {visible.map((item, index) => (
              <li
                key={item.id}
                className='wk-paint-card'
                data-movie={item.id}
                data-current={item.id === currentId ? 'true' : undefined}
              >
                <button
                  type='button'
                  className='wk-paint-card-open'
                  aria-label={`${t(strings.openMovie)} ${String(index + 1)}`}
                  disabled={busy.has(item.id)}
                  onClick={() => onOpen(item.id)}
                >
                  <WorkThumbnail works={works} summary={item} />
                </button>
                <div className='wk-paint-card-actions'>
                  <IconButton
                    label={t(strings.copyMovie)}
                    icon={<EmojiPicture id='clipboard' />}
                    disabled={busy.has(item.id)}
                    onClick={() => void copyWork(item.id)}
                  />
                  <IconButton
                    label={t(strings.deleteMovie)}
                    icon={<EmojiPicture id='trash-can' />}
                    disabled={busy.has(item.id)}
                    onClick={(event) => void trashWork(item.id, event.detail === 0)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PickerPanel>
  );
}
