import { Download, FolderDown, Printer, Undo2 } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import {
  isBridgeError,
  type ExportedPicture,
  type PictureSummary,
  type WorkSummary,
} from '../../core/platform/bridge.ts';
import type { WorkKind } from '../../core/platform/names.ts';
import { RECENTLY_DELETED_MS } from '../../core/platform/retention.ts';
import { datedFileStem } from '../../core/storage/backup.ts';
import type { Profile } from '../../core/storage/schemas.ts';
import { t, type StringHandle } from '../../core/strings/defineStrings.ts';
import { PictureThumbnail } from '../../features/paint-studio/gallery/PictureThumbnail.tsx';
import { WorkThumbnail } from '../../features/paint-studio/gallery/WorkThumbnail.tsx';
import type { ProfilePictures, ProfileWorks } from '../session/sessionStore.ts';
import { useShellPlatform } from '../shell/shellPlatform.tsx';
import { formatDate } from './dates.ts';
import { ProfileBadge } from './ProfilesSection.tsx';
import { strings } from './strings.ts';
import { useChildPictures, useChildWorks, useListing, useWorkListing } from './useChildPictures.ts';

/** The name of a button that acts on one picture, such as "Save: Picture 2, May 3, 2026". */
const action = (verb: StringHandle, label: string) => `${t(verb)}: ${label}`;
const worksLoadError = (kinds: readonly WorkKind[]) =>
  `${t(strings.worksLoadProblem)} ${kinds.map((kind) => t(strings[`work-${kind}`])).join(', ')}.`;

/** What the last action did, in words: news in `status`, trouble in `problem`. */
interface Report {
  readonly status: string;
  readonly problem: string;
}
const QUIET: Report = { status: '', problem: '' };

/** One action at a time, so a second tap never starts a second dialog. */
function useOneAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report>(QUIET);
  const run = async (working: string, failure: (error: unknown) => string, work: () => Promise<Partial<Report>>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setReport({ ...QUIET, status: working });
    try {
      const done = await work();
      setReport({ ...QUIET, ...done });
    } catch (error) {
      setReport({ ...QUIET, problem: failure(error) });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, report, run };
}

async function readPicture(pictures: ProfilePictures, id: string): Promise<Uint8Array> {
  const read = await pictures.read(id, 'picture');
  if (!read.ok) throw read.error;
  return read.value;
}

function saveAllProblem(error: unknown): string {
  if (isBridgeError(error) && error.code === 'too-large') return t(strings.picturesTooLarge);
  if (isBridgeError(error) && error.code === 'storage-full') return t(strings.picturesSaveFull);
  return t(strings.pictureSaveProblem);
}

/**
 * A child's saved pictures, to save or print, and those deleted or painted over lately, to bring
 * back. The parent corner is behind the parent gate, so none of these ask it again.
 */
export function PicturesSection({ profile }: { profile: Profile }) {
  const pictures = useChildPictures(profile.id);
  const works = useChildWorks(profile.id);
  const gallery = useListing(pictures, 'gallery');
  const savedWorks = useWorkListing(works, 'saved');
  const platform = useShellPlatform();
  const headingId = useId();
  const worksHeadingId = useId();
  const { busy, report, run } = useOneAction();
  const items = gallery.items ?? [];
  const workItems = savedWorks.items ?? [];

  const exportOne = (id: string) =>
    void run(
      '',
      () => t(strings.pictureSaveProblem),
      async () => {
        const png = await readPicture(pictures, id);
        const result = await platform.output.exportPicture(png, `Wild Kids picture ${id.slice(0, 8)}`);
        return { status: result === 'saved' ? t(strings.pictureSaved) : '' };
      },
    );

  const printOne = (id: string) =>
    void run(
      '',
      () => t(strings.picturePrintProblem),
      async () => {
        const result = await platform.output.printPicture(await readPicture(pictures, id));
        return { status: result === 'printed' ? t(strings.picturePrinted) : '' };
      },
    );

  const exportAll = () =>
    void run(t(strings.picturesSaving), saveAllProblem, async () => {
      const all: ExportedPicture[] = [];
      for (const item of items) {
        all.push({
          png: await readPicture(pictures, item.id),
          fileStem: datedFileStem('Wild Kids picture', item.updatedAt),
        });
      }
      const result = await platform.output.exportPictures(all);
      return { status: t(result === 'saved' ? strings.picturesAllSaved : strings.saveCancelled) };
    });

  return (
    <>
      <section className='wk-parent-section' aria-labelledby={headingId}>
        <h2 id={headingId}>{t(strings.childPictures)}</h2>
        <p className='wk-parent-about'>{t(strings.childPicturesAbout)}</p>
        <ProfileBadge profile={profile} />
        {gallery.failed && (
          <p role='alert' className='wk-parent-problem-text'>
            {t(strings.picturesLoadProblem)}
          </p>
        )}
        {gallery.items === null ? (
          !gallery.failed && <p className='wk-parent-empty'>{t(strings.picturesLoading)}</p>
        ) : items.length === 0 ? (
          <p className='wk-parent-empty'>{t(strings.picturesEmpty)}</p>
        ) : (
          <div className='wk-parent-row'>
            <Button
              variant='primary'
              icon={<FolderDown className='wk-lucide' aria-hidden='true' />}
              disabled={busy}
              onClick={exportAll}
            >
              {t(strings.saveAllPictures)}
            </Button>
          </div>
        )}
        <output className='wk-parent-about'>{report.status}</output>
        <p role='alert' className='wk-parent-problem-text'>
          {report.problem}
        </p>
        <PictureGrid pictures={pictures} items={items}>
          {(item, label) => (
            <>
              <p className='wk-parent-picture-date'>{formatDate(item.updatedAt)}</p>
              <div className='wk-parent-row'>
                <Button
                  icon={<Download className='wk-lucide' aria-hidden='true' />}
                  disabled={busy}
                  aria-label={action(strings.savePicture, label)}
                  onClick={() => exportOne(item.id)}
                >
                  {t(strings.savePicture)}
                </Button>
                <Button
                  icon={<Printer className='wk-lucide' aria-hidden='true' />}
                  disabled={busy}
                  aria-label={action(strings.printPicture, label)}
                  onClick={() => printOne(item.id)}
                >
                  {t(strings.printPicture)}
                </Button>
              </div>
            </>
          )}
        </PictureGrid>
      </section>
      {(workItems.length > 0 || savedWorks.failed) && (
        <section className='wk-parent-section' aria-labelledby={worksHeadingId}>
          <h2 id={worksHeadingId}>{t(strings.savedWorksTitle)}</h2>
          <p className='wk-parent-about'>{t(strings.savedWorksAbout)}</p>
          {savedWorks.failed && (
            <div className='wk-parent-row'>
              <p role='alert' className='wk-parent-problem-text'>
                {worksLoadError(savedWorks.failedKinds)}
              </p>
              <Button onClick={savedWorks.reload}>{t(strings.tryAgain)}</Button>
            </div>
          )}
          {workItems.length > 0 && (
            <ul className='wk-parent-pictures'>
              {workItems.map((item) => {
                const kindLabel = t(strings[`work-${item.kind}`]);
                const date = formatDate(item.updatedAt);
                const alt = date === '' ? kindLabel : `${kindLabel}, ${date}`;
                return (
                  <li key={`${item.kind}:${item.id}`} className='wk-parent-picture'>
                    <div className='wk-parent-picture-frame'>
                      <WorkThumbnail works={works} summary={item} alt={alt} className='wk-parent-picture-img' />
                    </div>
                    <p className='wk-parent-picture-date'>{kindLabel}</p>
                    <p className='wk-parent-picture-date'>{date}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <RecentlyDeleted
        pictures={pictures}
        works={works}
        onRestored={() => {
          gallery.reload();
          savedWorks.reload();
        }}
      />
    </>
  );
}

/**
 * Pictures and saved works the child deleted or painted over. "Deleted" ones stay 30 days; ones
 * still in trash, where Undo is offered, have no date yet. Nothing here deletes anything.
 */
function RecentlyDeleted({
  pictures,
  works,
  onRestored,
}: {
  pictures: ProfilePictures;
  works: ProfileWorks;
  onRestored: () => void;
}) {
  const trash = useListing(pictures, 'trash');
  const deleted = useListing(pictures, 'deleted');
  const workTrash = useWorkListing(works, 'trash');
  const workDeleted = useWorkListing(works, 'deleted');
  const headingId = useId();
  const { busy, report, run } = useOneAction();
  const items = [...(trash.items ?? []), ...(deleted.items ?? [])];
  const deletedWorks: readonly WorkSummary[] = [...(workTrash.items ?? []), ...(workDeleted.items ?? [])];
  const failedWorkKinds = [...new Set([...workTrash.failedKinds, ...workDeleted.failedKinds])];
  const pictureFailed = trash.failed || deleted.failed;
  const worksFailed = failedWorkKinds.length > 0;
  const failed = pictureFailed || worksFailed;
  const loading =
    trash.items === null || deleted.items === null || workTrash.items === null || workDeleted.items === null;

  const reloadDeleted = () => {
    if (trash.failed) trash.reload();
    if (deleted.failed) deleted.reload();
    if (workTrash.failed) workTrash.reload();
    if (workDeleted.failed) workDeleted.reload();
  };

  const bringBack = (id: string) =>
    void run(
      '',
      () => t(strings.bringBackProblem),
      async () => {
        const restored = await pictures.restore(id);
        trash.reload();
        deleted.reload();
        if (!restored.ok) throw restored.error;
        onRestored();
        return { status: t(strings.broughtBack) };
      },
    );

  const bringBackWork = (kind: WorkKind, id: string) =>
    void run(
      '',
      () => t(strings.workBringBackProblem),
      async () => {
        const restored = await works.restore(kind, id);
        workTrash.reload();
        workDeleted.reload();
        if (!restored.ok) throw restored.error;
        onRestored();
        return { status: t(strings.workBroughtBack) };
      },
    );

  return (
    <section className='wk-parent-section' aria-labelledby={headingId}>
      <h2 id={headingId}>{t(strings.deletedTitle)}</h2>
      <p className='wk-parent-about'>{t(strings.deletedAbout)}</p>
      {pictureFailed && (
        <div className='wk-parent-row'>
          <p role='alert' className='wk-parent-problem-text'>
            {t(strings.picturesLoadProblem)}
          </p>
          <Button onClick={reloadDeleted}>{t(strings.tryAgain)}</Button>
        </div>
      )}
      {worksFailed && (
        <div className='wk-parent-row'>
          <p role='alert' className='wk-parent-problem-text'>
            {worksLoadError(failedWorkKinds)}
          </p>
          <Button onClick={reloadDeleted}>{t(strings.tryAgain)}</Button>
        </div>
      )}
      {loading ? (
        !failed && <p className='wk-parent-empty'>{t(strings.picturesLoading)}</p>
      ) : !failed && items.length === 0 && deletedWorks.length === 0 ? (
        <p className='wk-parent-empty'>{t(strings.deletedEmpty)}</p>
      ) : null}
      <output className='wk-parent-about'>{report.status}</output>
      <p role='alert' className='wk-parent-problem-text'>
        {report.problem}
      </p>
      <PictureGrid pictures={pictures} items={items}>
        {(item, label) => (
          <>
            {item.deletedAt === undefined ? (
              <p className='wk-parent-picture-date'>{t(strings.justDeleted)}</p>
            ) : (
              <p className='wk-parent-picture-date'>
                {t(strings.removedOn)} {formatDate(item.deletedAt)}
                <br />
                {t(strings.keptUntil)} {formatDate(item.deletedAt + RECENTLY_DELETED_MS)}
              </p>
            )}
            <div className='wk-parent-row'>
              <Button
                icon={<Undo2 className='wk-lucide' aria-hidden='true' />}
                disabled={busy}
                aria-label={action(strings.bringBack, label)}
                onClick={() => bringBack(item.id)}
              >
                {t(strings.bringBack)}
              </Button>
            </div>
          </>
        )}
      </PictureGrid>
      {deletedWorks.length > 0 && (
        <ul className='wk-parent-pictures'>
          {deletedWorks.map((item) => {
            const kindLabel = t(strings[`work-${item.kind}`]);
            const date = formatDate(item.updatedAt);
            const label = date === '' ? kindLabel : `${kindLabel}, ${date}`;
            return (
              <li key={`${item.kind}:${item.id}`} className='wk-parent-picture'>
                <div className='wk-parent-picture-frame'>
                  <WorkThumbnail works={works} summary={item} alt={label} className='wk-parent-picture-img' />
                </div>
                <p className='wk-parent-picture-date'>{kindLabel}</p>
                {item.deletedAt === undefined ? (
                  <p className='wk-parent-picture-date'>{t(strings.justDeleted)}</p>
                ) : (
                  <p className='wk-parent-picture-date'>
                    {t(strings.removedOn)} {formatDate(item.deletedAt)}
                    <br />
                    {t(strings.keptUntil)} {formatDate(item.deletedAt + RECENTLY_DELETED_MS)}
                  </p>
                )}
                <div className='wk-parent-row'>
                  <Button
                    icon={<Undo2 className='wk-lucide' aria-hidden='true' />}
                    disabled={busy}
                    aria-label={action(strings.bringBack, label)}
                    onClick={() => bringBackWork(item.kind, item.id)}
                  >
                    {t(strings.bringBack)}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Thumbnails with what goes under each one. `label` names a picture for its buttons. */
function PictureGrid({
  pictures,
  items,
  children,
}: {
  pictures: ProfilePictures;
  items: readonly PictureSummary[];
  children: (item: PictureSummary, label: string) => ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <ul className='wk-parent-pictures'>
      {items.map((item, index) => {
        const date = formatDate(item.updatedAt);
        const number = `${t(strings.pictureItem)} ${String(index + 1)}`;
        const label = date === '' ? number : `${number}, ${date}`;
        return (
          <li key={item.id} className='wk-parent-picture'>
            <div className='wk-parent-picture-frame'>
              <PictureThumbnail pictures={pictures} summary={item} alt={label} className='wk-parent-picture-img' />
            </div>
            {children(item, label)}
          </li>
        );
      })}
    </ul>
  );
}
