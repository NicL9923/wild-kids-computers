import { BookOpen, Check, FolderOpen, Play, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePictures, useWorks } from '../../app/session/sessionHooks.ts';
import { Button } from '../../components/ui/Button.tsx';
import type { ProjectSpec } from '../../core/curriculum/catalog/buildTopic.ts';
import type { PaintGuide, ProjectTool } from '../../core/curriculum/catalog/schema.ts';
import { completeLesson, saveProjectLink, type Journal } from '../../core/curriculum/journal.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings } from './strings.ts';
import type { SpeakControlProps } from './useSpeakControl.ts';

export interface OpenProjectOptions {
  readonly workId?: string;
  readonly paint?: PaintGuide;
}

interface ProjectStepProps {
  readonly lessonId: string;
  readonly project: ProjectSpec;
  readonly journal: Journal;
  readonly now: () => Date;
  readonly update: (change: (current: Journal) => Journal) => void;
  readonly openProjectTool?: ((tool: ProjectTool, options?: OpenProjectOptions) => void) | undefined;
  /** Whether the place a tool lives in is open to this child. A closed tool gets no button. */
  readonly canOpenProjectTool?: ((tool: ProjectTool) => boolean) | undefined;
  readonly speak?: ((handle: SpokenHandle) => void) | undefined;
  readonly backToTopic?: (() => void) | undefined;
  readonly topicTitle?: SpokenHandle | undefined;
  readonly sayControl: (handle: SpokenHandle) => SpeakControlProps;
}

interface SavedItemChoice {
  readonly id: string;
  readonly updatedAt: number;
}

/**
 * Multi-sitting project view: tracks 2 or 3 sittings, lets the child open the named making tool,
 * links a saved picture/book/movie so they can come back and improve it, and records completion
 * once every sitting is finished.
 */
export function ProjectStep({
  lessonId,
  project,
  journal,
  now,
  update,
  openProjectTool,
  canOpenProjectTool = () => true,
  speak,
  backToTopic,
  topicTitle,
  sayControl,
}: ProjectStepProps) {
  const pictures = usePictures();
  const works = useWorks();
  const [savedItems, setSavedItems] = useState<readonly SavedItemChoice[] | null>(null);
  const [pickingWork, setPickingWork] = useState(false);

  const link = journal.projects[lessonId];
  const doneSet = new Set(link?.sittingsDone ?? []);
  const currentSitting = project.sittings.find((sitting) => !doneSet.has(sitting.id)) ?? project.sittings.at(-1);
  const allSittingsDone = project.sittings.every((sitting) => doneSet.has(sitting.id));
  const activeTool: ProjectTool = currentSitting?.tool ?? project.tool;
  const activePaint: PaintGuide | undefined = currentSitting?.paint ?? project.paint;
  const supportsWorkId = project.tool === 'paint' || project.tool === 'book' || project.tool === 'movie';

  useEffect(() => {
    if (!supportsWorkId) return;
    let cancelled = false;
    const load = async () => {
      if (project.tool === 'paint') {
        const result = await pictures.list('gallery');
        if (!cancelled && result.ok) {
          setSavedItems(result.value.map((item) => ({ id: item.id, updatedAt: item.updatedAt })));
        }
      } else if (project.tool === 'book' || project.tool === 'movie') {
        const result = await works.list(project.tool, 'saved');
        if (!cancelled && result.ok) {
          setSavedItems(result.value.items.map((item) => ({ id: item.id, updatedAt: item.updatedAt })));
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [pictures, works, project.tool, supportsWorkId]);

  const linkedWorkAvailable =
    link?.workId !== undefined && (savedItems === null || savedItems.some((item) => item.id === link.workId));
  const openToolLabel = strings[`tool-${activeTool}`];

  const handleOpenTool = () => {
    // A picture, book, or movie the child has since deleted cannot be opened, so start a new one.
    const workId = activeTool === project.tool && linkedWorkAvailable ? link.workId : undefined;
    update((prev) =>
      saveProjectLink(prev, lessonId, {
        tool: project.tool,
        ...(workId !== undefined ? { workId } : {}),
        workedAt: now(),
      }),
    );
    openProjectTool?.(activeTool, {
      ...(workId !== undefined ? { workId } : {}),
      ...(activePaint !== undefined ? { paint: activePaint } : {}),
    });
  };

  const handleLinkWork = (workId: string) => {
    setPickingWork(false);
    update((prev) =>
      saveProjectLink(prev, lessonId, {
        tool: project.tool,
        workId,
        workedAt: now(),
      }),
    );
    openProjectTool?.(project.tool, { workId });
  };

  const handleFinishSitting = () => {
    if (currentSitting === undefined) return;
    const moment = now();
    const nextDoneCount = doneSet.size + (doneSet.has(currentSitting.id) ? 0 : 1);
    const willFinishAll = nextDoneCount >= project.sittings.length;
    update((prev) => {
      const next = saveProjectLink(prev, lessonId, {
        tool: project.tool,
        sittingDone: currentSitting.id,
        workedAt: moment,
      });
      const updatedDone = new Set(next.projects[lessonId]?.sittingsDone ?? []);
      if (project.sittings.every((sitting) => updatedDone.has(sitting.id))) {
        return completeLesson(next, lessonId, moment);
      }
      return next;
    });
    if (willFinishAll) speak?.(strings.projectAllDone);
    else speak?.(project.improve);
  };

  return (
    <div className='fg-center' data-project-tool={project.tool}>
      <ol className='fg-project-sittings'>
        {project.sittings.map((sitting) => {
          const isDone = doneSet.has(sitting.id);
          const isCurrent = !allSittingsDone && sitting.id === currentSitting?.id;
          return (
            <li
              key={sitting.id}
              className='fg-project-sitting'
              data-sitting-id={sitting.id}
              data-done={isDone}
              data-current={isCurrent}
            >
              <button
                type='button'
                className='fg-project-sitting-btn'
                {...sayControl(sitting.prompt)}
                onClick={() => speak?.(sitting.prompt)}
              >
                <strong>{t(sitting.title)}</strong>
                <span>{t(sitting.prompt)}</span>
              </button>
              {isDone && (
                <span>
                  <Check aria-hidden='true' /> {t(strings.projectDone)}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {(doneSet.size > 0 || link?.workId !== undefined) && (
        <button
          type='button'
          className='fg-project-improve-btn'
          data-project-improve='true'
          {...sayControl(project.improve)}
          onClick={() => speak?.(project.improve)}
        >
          <Volume2 aria-hidden='true' />
          <span className='fg-lesson-text'>{t(project.improve)}</span>
        </button>
      )}

      {allSittingsDone && <p className='fg-paper-note'>{t(strings.projectAllDone)}</p>}

      <div className='fg-row'>
        {openProjectTool !== undefined && canOpenProjectTool(activeTool) && (
          <Button
            variant='primary'
            {...sayControl(linkedWorkAvailable ? strings.projectReturn : openToolLabel)}
            onClick={handleOpenTool}
          >
            <Play />
            {t(linkedWorkAvailable ? strings.projectReturn : openToolLabel)}
          </Button>
        )}

        {supportsWorkId &&
          (savedItems?.length ?? 0) > 0 &&
          openProjectTool !== undefined &&
          canOpenProjectTool(project.tool) && (
            <Button {...sayControl(strings.projectPickWork)} onClick={() => setPickingWork((open) => !open)}>
              <FolderOpen />
              {t(strings.projectPickWork)}
            </Button>
          )}

        {!allSittingsDone && currentSitting !== undefined && (
          <Button {...sayControl(strings.projectSittingDone)} onClick={handleFinishSitting}>
            <Check />
            {t(strings.projectSittingDone)}
          </Button>
        )}

        {allSittingsDone && backToTopic !== undefined && topicTitle !== undefined && (
          <Button {...sayControl(topicTitle)} onClick={backToTopic}>
            <BookOpen />
            {t(topicTitle)}
          </Button>
        )}
      </div>

      {pickingWork && savedItems !== null && savedItems.length > 0 && (
        <div className='fg-project-works'>
          {savedItems.map((item, index) => {
            const label = [t(strings.projectReturn), String(index + 1)].join(' ');
            return (
              <Button
                key={item.id}
                data-saved-work={item.id}
                aria-pressed={link?.workId === item.id}
                onClick={() => handleLinkWork(item.id)}
              >
                {label}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
