import { Printer } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import type { ProfileWorks } from '../../../app/session/sessionStore.ts';
import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { createScope } from '../../../core/activityKit/scope.ts';
import { compareWorkSummaries, type WorkSummary } from '../../../core/platform/bridge.ts';
import type { WorkKind } from '../../../core/platform/names.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { TrashUndo, type TrashOffer } from '../gallery/trashUndo.ts';
import { WorkThumbnail } from '../gallery/WorkThumbnail.tsx';
import { EmojiPicture, Glyph, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import type { WorkCopyResult, WorkRestoreResult, WorkTrashResult } from '../works/workDraftController.ts';

const UNDO_DELETE_MS = 12_000;

function includeWork(current: readonly WorkSummary[], added: WorkSummary): WorkSummary[] {
  return [...current.filter((item) => item.id !== added.id), added].toSorted(compareWorkSummaries);
}

export interface WorkLibraryLabels {
  readonly title: SpokenHandle;
  readonly empty: SpokenHandle;
  readonly open: SpokenHandle;
  readonly copy: SpokenHandle;
  readonly remove: SpokenHandle;
  readonly gone: SpokenHandle;
  readonly bringBack: SpokenHandle;
  readonly loadFailed: SpokenHandle;
  readonly actionFailed: SpokenHandle;
  readonly newItem: SpokenHandle;
  readonly printItem?: SpokenHandle;
}

/** Shared library overlay for saved works (books and sticker scenes) with copy and undoable trash. */
export function WorkLibraryDialog({
  kind,
  works,
  currentId,
  labels,
  onOpen,
  onCopy,
  onTrash,
  onRestore,
  onNew,
  onPrint,
  onClose,
  say,
}: {
  kind: WorkKind;
  works: ProfileWorks;
  currentId: string | null;
  labels: WorkLibraryLabels;
  onOpen: (id: string) => void;
  onCopy: (id: string, destinationId: string) => Promise<WorkCopyResult>;
  onTrash: (id: string, deletionId: string) => Promise<WorkTrashResult>;
  onRestore: (id: string) => Promise<WorkRestoreResult>;
  onNew?: (() => void) | undefined;
  onPrint?: (() => void) | undefined;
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
      purge: (id, deletionId) => void works.purge(kind, id, deletionId),
      onChange: setOffer,
      restore: async (id) => {
        setErrorLine(null);
        const restored = await onRestoreRef.current(id);
        if (scope.disposed) return false;
        if (!restored.ok) {
          setErrorLine(labels.actionFailed);
          say(labels.actionFailed);
          return false;
        }
        setItems((current) => includeWork(current ?? [], restored.value));
        setTrashed((current) => new Set([...current].filter((item) => item !== id)));
        say(labels.bringBack);
        return true;
      },
    });
    undo.current = trashUndo;
    void (async () => {
      const [saved, trash] = await Promise.all([works.list(kind, 'saved'), works.list(kind, 'trash')]);
      if (scope.disposed) return;
      if (!saved.ok || !trash.ok) {
        setErrorLine(labels.loadFailed);
        setItems([]);
        say(labels.loadFailed);
        return;
      }
      setItems(saved.value.items);
      for (const entry of trash.value.items) trashUndo.trashed(entry.id, false, entry.deletionId);
      if (saved.value.items.length === 0) say(labels.empty);
    })();
    return () => {
      mounted.current = false;
      trashUndo.close();
      scope.dispose();
    };
  }, [kind, works, say, labels.actionFailed, labels.bringBack, labels.empty, labels.loadFailed]);

  useEffect(() => {
    if (offer !== null && !offer.restoring) undo.current?.visible(offer);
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
        setErrorLine(labels.actionFailed);
        say(labels.actionFailed);
        return;
      }
      setItems((current) => includeWork(current ?? [], result.value));
      say(labels.copy);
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
        setErrorLine(labels.actionFailed);
        say(labels.actionFailed);
        return;
      }
      undo.current?.trashed(id, focus, deletionId);
      setTrashed((current) => new Set(current).add(id));
      say(labels.gone);
    } finally {
      pending.current.delete(id);
      if (mounted.current) setBusy(new Set(pending.current));
    }
  };

  const visible = items === null ? null : items.filter((item) => !trashed.has(item.id));
  const activeLine = errorLine ?? (visible !== null && visible.length === 0 ? labels.empty : labels.title);

  return (
    <PickerPanel title={t(labels.title)} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-book-dialog-body'>
        {(onNew !== undefined || (onPrint !== undefined && labels.printItem !== undefined)) && (
          <div className='wk-book-library-extras'>
            {onNew !== undefined && (
              <StudioButton
                className='wk-book-inline-btn'
                label={t(labels.newItem)}
                picture={<Glyph name='paper' />}
                onClick={() => {
                  onClose();
                  onNew();
                }}
              />
            )}
            {onPrint !== undefined && labels.printItem !== undefined && (
              <StudioButton
                className='wk-book-inline-btn'
                label={t(labels.printItem)}
                picture={<Printer aria-hidden='true' className='wk-lucide' />}
                onClick={() => {
                  onClose();
                  onPrint();
                }}
              />
            )}
          </div>
        )}
        {offer !== null && (
          <output className='wk-paint-undo-delete'>
            <span className='wk-reading-text'>{t(labels.gone)}</span>
            <button
              type='button'
              className='wk-button'
              data-variant='primary'
              disabled={offer.restoring}
              onClick={() => void undo.current?.bringBack(offer)}
            >
              <InterfaceIcon name='undo' />
              <span className='wk-reading-text'>{t(labels.bringBack)}</span>
            </button>
          </output>
        )}
        {errorLine !== null && <output className='wk-paint-problem'>{t(errorLine)}</output>}
        {visible !== null && visible.length === 0 && (
          <div className='wk-paint-empty'>
            <EmojiPicture id='picture' />
            <p className='wk-reading-text'>{t(labels.empty)}</p>
          </div>
        )}
        {visible !== null && visible.length > 0 && (
          <ul className='wk-paint-gallery-grid' aria-label={t(labels.title)}>
            {visible.map((item, index) => (
              <li
                key={item.id}
                className='wk-paint-card'
                data-work-id={item.id}
                data-work-kind={kind}
                data-current={item.id === currentId ? 'true' : undefined}
              >
                <button
                  type='button'
                  className='wk-paint-card-open'
                  aria-label={`${t(labels.open)} ${String(index + 1)}`}
                  disabled={busy.has(item.id)}
                  onClick={() => onOpen(item.id)}
                >
                  <WorkThumbnail works={works} summary={item} />
                </button>
                <div className='wk-paint-card-actions'>
                  <IconButton
                    label={t(labels.copy)}
                    icon={<EmojiPicture id='clipboard' />}
                    disabled={busy.has(item.id)}
                    onClick={() => void copyWork(item.id)}
                  />
                  <IconButton
                    label={t(labels.remove)}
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
