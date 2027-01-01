import { useEffect, useRef } from 'react';
import { newPictureId } from '../../../../core/storage/ids.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { WorkDraftController, WorkDraftState } from '../../works/workDraftController.ts';
import { appendBlankPage, type BookDraft } from '../bookModel.ts';
import { clearPendingBookPage, encodeStartingPicturePng, peekPendingBookPage } from './pendingBookPage.ts';
import { strings } from './strings.ts';

/**
 * Consumes a staged sticker scene or robot drawing when Make a book opens and places it directly
 * onto the first open page (or appends a new page if page 1 already has a picture).
 */
export function usePendingBookPage({
  draft,
  controller,
  maxPages,
  setPageIndex,
  say,
  onSnap,
}: {
  readonly draft: WorkDraftState<BookDraft>;
  readonly controller: WorkDraftController<'book', BookDraft>;
  readonly maxPages: number;
  readonly setPageIndex: (index: number) => void;
  readonly say: (handle: SpokenHandle) => void;
  readonly onSnap: () => void;
}): void {
  const consumedRef = useRef<object | null>(null);
  const readyToken = draft.status === 'ready' ? draft.token : null;
  const deleting = draft.status === 'ready' ? draft.deleting : false;

  useEffect(() => {
    if (readyToken === null || deleting) return;
    const pending = peekPendingBookPage();
    if (pending === null || consumedRef.current === pending) return;
    consumedRef.current = pending;
    const expectedToken = readyToken;
    let active = true;

    void (async () => {
      try {
        const png = await encodeStartingPicturePng(pending);
        if (!active) return;
        const assetId = newPictureId();
        let targetIndex = 0;
        const applied = controller.edit(
          (current) => {
            const first = current.pages[0];
            if (first !== undefined && first.pictureAsset === null) {
              targetIndex = 0;
              return {
                ...current,
                pages: current.pages.map((page, index) => (index === 0 ? { ...page, pictureAsset: assetId } : page)),
              };
            }
            const added = appendBlankPage(current.pages, current.pages.length - 1, maxPages, newPictureId());
            if (added === null) return current;
            targetIndex = added.index;
            return {
              ...current,
              pages: added.pages.map((page, index) =>
                index === added.index ? { ...page, pictureAsset: assetId } : page,
              ),
            };
          },
          { putAssets: { [assetId]: png }, expectedToken },
        );
        clearPendingBookPage(pending);
        if (applied) {
          setPageIndex(targetIndex);
          onSnap();
        }
      } catch {
        clearPendingBookPage(pending);
        if (active) say(strings.bookAddFailed);
      }
    })();

    return () => {
      active = false;
    };
  }, [readyToken, deleting, controller, maxPages, setPageIndex, say, onSnap]);
}
