import { Navigate, useBlocker, useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { useRef } from 'react';
import { ACTIVITY_PATH } from '../../activityShell/paths.ts';
import { useSessionLimit } from '../../app/closing/useSessionLimit.ts';
import { HOME_PATH, START_PATH } from '../../app/paths.ts';
import { useActiveProfile, useSessionStatus, useSettings } from '../../app/session/sessionHooks.ts';
import { isFieldGuideHidden } from '../../core/curriculum/access.ts';
import type { ProjectTool } from '../../core/curriculum/catalog/schema.ts';
import { buildPaintGuide } from '../../core/curriculum/paintGuides.ts';
import { isSafeId } from '../../core/platform/names.ts';
import { PAINT_BOOK_PATH, PAINT_MOVING_PICTURES_PATH, PAINT_STUDIO_PATH } from '../paint-studio/paths.ts';
import { openPaintStudioWith } from '../paint-studio/startingPicture.ts';
import { FieldGuide } from './FieldGuide.tsx';
import { lessonAccessFromSettings } from './lessonAccess.ts';
import { parseGuideSearch } from './guideSearch.ts';
import type { OpenProjectOptions } from './ProjectStep.tsx';
import type { KeepColoring } from './useColoringKeeper.ts';

function readParam(params: unknown, key: string): string | undefined {
  if (typeof params !== 'object' || params === null) return undefined;
  const value: unknown = Reflect.get(params, key);
  return isSafeId(value) ? value : undefined;
}

function asSearchObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value));
}

export default function DesktopGuide() {
  const profile = useActiveProfile();
  const status = useSessionStatus();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const params: unknown = useParams({ strict: false });
  const location = useLocation();
  const { closeIfLimitReached } = useSessionLimit();
  const keep = useRef<KeepColoring | null>(null);

  // Every way out, the session limit and browser history too, waits for the gallery save.
  useBlocker({
    shouldBlockFn: async () => keep.current !== null && !(await keep.current()),
    enableBeforeUnload: false,
  });

  if (status === 'loading') return null;
  if (profile === null || status !== 'ready') return <Navigate to={START_PATH} replace />;

  const access = lessonAccessFromSettings(profile.band, settings);
  if (isFieldGuideHidden(access.hiddenModules)) {
    return <Navigate to={HOME_PATH} replace />;
  }

  const search = parseGuideSearch(asSearchObject(location.search));
  const initialTopicId = readParam(params, 'topicId') ?? search.topic;
  const initialLessonId = readParam(params, 'lessonId') ?? search.lesson;

  const openProjectTool = (tool: ProjectTool, options?: OpenProjectOptions) => {
    switch (tool) {
      case 'paint':
        if (options?.workId !== undefined) {
          void navigate({ to: PAINT_STUDIO_PATH, search: { picture: options.workId } });
        } else {
          void navigate({ to: openPaintStudioWith(buildPaintGuide(options?.paint ?? 'blank')) });
        }
        return;
      case 'book':
        void navigate({
          to: PAINT_BOOK_PATH,
          ...(options?.workId !== undefined ? { search: { book: options.workId } } : {}),
        });
        return;
      case 'movie':
        void navigate({
          to: PAINT_MOVING_PICTURES_PATH,
          ...(options?.workId !== undefined ? { search: { movie: options.workId } } : {}),
        });
        return;
      case 'robot':
        void navigate({ to: ACTIVITY_PATH('robot-free-draw') });
        return;
      case 'toy-table':
        void navigate({ to: ACTIVITY_PATH('count-it-and-chart-it') });
        return;
    }
  };

  return (
    <FieldGuide
      key={`${profile.id}:${initialTopicId ?? ''}:${initialLessonId ?? ''}`}
      profile={profile}
      keepRef={keep}
      initialTopicId={initialTopicId}
      initialLessonId={initialLessonId}
      exit={() => void navigate({ to: HOME_PATH })}
      openPaint={(guide) => void navigate({ to: openPaintStudioWith(buildPaintGuide(guide)) })}
      openActivity={(activityId) => void navigate({ to: ACTIVITY_PATH(activityId) })}
      openProjectTool={openProjectTool}
      closeIfLimitReached={closeIfLimitReached}
    />
  );
}
