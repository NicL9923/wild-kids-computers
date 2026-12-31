// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ParentGateProvider } from '../../app/parent-gate/ParentGate.tsx';
import { SessionProvider } from '../../app/session/SessionProvider.tsx';
import { createSessionStore } from '../../app/session/sessionStore.ts';
import { createFakeBridge } from '../../app/session/testing/fakeBridge.ts';
import { createAudioEngine } from '../../audio/audioEngine.ts';
import { AudioProvider } from '../../audio/AudioProvider.tsx';
import { CONTINUOUS } from '../../audio/sfx/continuous.ts';
import { ONE_SHOTS } from '../../audio/sfx/oneShots.ts';
import { BANDS, type Band } from '../../core/bands.ts';
import {
  canReplayLesson,
  isFieldGuideHidden,
  isLessonAllowed,
  isTopicFinished,
  resolveDirectLesson,
  resolveDirectTopic,
  searchLessons,
  visibleCompletedLessons,
  visibleLessonsForTopic,
  visibleTopics,
} from '../../core/curriculum/access.ts';
import { buildTopic, topicStringSpecs } from '../../core/curriculum/catalog/buildTopic.ts';
import { modules } from '../../core/curriculum/catalog/index.ts';
import { topicSchema } from '../../core/curriculum/catalog/schema.ts';
import { journalDocument } from '../../core/curriculum/journal.ts';
import { TOPIC_IDS } from '../../core/curriculum/topicIds.ts';
import { pickWarmup } from '../../core/curriculum/warmup.ts';
import { documentNames } from '../../core/platform/names.ts';
import { appDocument, type Profile } from '../../core/storage/schemas.ts';
import { defineStrings } from '../../core/strings/defineStrings.ts';
import { FieldGuide } from './FieldGuide.tsx';
import { buildLessonAccess } from './lessonAccess.ts';
import { ParentNotes } from './ParentNotes.tsx';
import { parseGuideSearch } from './guideSearch.ts';
import { GUIDE_LESSON_PATH, GUIDE_PATH, GUIDE_TOPIC_PATH } from './paths.ts';
import { routes } from './routes.ts';
import type { KeepColoring } from './useColoringKeeper.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SECRET_TITLE = 'Growing body private';

function catalogWithParentOpenedLesson() {
  const raw = topicSchema.parse({
    id: 'anatomy',
    title: 'Anatomy',
    icon: 'bone',
    lessons: [
      {
        id: 'five-senses-band-3-5',
        band: 'band-3-5',
        title: 'Five senses',
        demoIcon: 'eye',
        demo: 'Eyes see.',
        question: 'What sees?',
        choices: [
          ['eye', 'Eyes'],
          ['ear', 'Ears'],
          ['nose', 'Nose'],
        ],
        answer: 0,
        because: 'Eyes see.',
        practice: 'Look around.',
      },
      {
        id: 'skeleton-band-6-8',
        band: 'band-6-8',
        title: 'Your skeleton',
        demoIcon: 'bone',
        demo: 'Bones support.',
        question: 'What supports?',
        choices: [
          ['bone', 'Bones'],
          ['ear', 'Ears'],
          ['nose', 'Nose'],
        ],
        answer: 0,
        because: 'Bones support.',
        practice: 'Feel your wrist.',
      },
      {
        id: 'organs-band-9-12',
        band: 'band-9-12',
        title: 'Organs working together',
        demoIcon: 'organ-lungs',
        demo: 'Heart pumps.',
        question: 'What pumps?',
        choices: [
          ['heart', 'Heart'],
          ['organ-lungs', 'Lungs'],
          ['organ-brain', 'Brain'],
        ],
        answer: 0,
        because: 'Heart pumps.',
        practice: 'Feel your pulse.',
      },
      {
        id: 'bodies-change-band-9-12',
        band: 'band-9-12',
        restrictedTo: 'band-9-12',
        parentOpens: true,
        title: SECRET_TITLE,
        demoIcon: 'person',
        demo: 'Bodies grow and change over time.',
        question: 'Who helps answer questions?',
        choices: [
          ['person', 'A trusted grown-up'],
          ['dog', 'A puppy'],
          ['cat', 'A kitten'],
        ],
        answer: 0,
        because: 'A trusted grown-up answers questions.',
        practice: 'Talk with a parent.',
      },
    ],
  });
  const str = defineStrings('test-route-gate', topicStringSpecs(raw));
  return [buildTopic(raw, str)];
}

async function mountDirect(
  band: Band,
  initialTopicId: string | undefined,
  initialLessonId: string | undefined,
  options: {
    catalog?: ReturnType<typeof catalogWithParentOpenedLesson>;
    hiddenModules?: readonly string[];
    openedRestricted?: readonly string[];
    completed?: readonly string[];
  } = {},
) {
  const profile: Profile = { id: `kid-${band}`, avatarId: 'fox', colorId: 'sky', band };
  const journalState = {
    ...journalDocument.defaults().state,
    completed: [...(options.completed ?? [])],
    days: Object.fromEntries((options.completed ?? []).map((id) => [id, '2026-10-01'])),
  };
  const fake = createFakeBridge({
    documents: {
      app: JSON.stringify({ ...appDocument.defaults(), firstLaunchDone: true, lastActiveProfileId: profile.id }),
      profiles: JSON.stringify({ version: 1, profiles: [profile] }),
      [documentNames.activity(profile.id, 'field-guide')]: JSON.stringify({ version: 2, state: journalState }),
    },
  });
  const store = createSessionStore({ bridge: fake.bridge });
  await store.start();
  const engine = createAudioEngine({
    environment: {
      createContext: () => null,
      clipUrl: () => undefined,
      fetchClip: async () => new ArrayBuffer(0),
      now: () => 0,
    },
    sfx: { oneShots: ONE_SHOTS, continuous: CONTINUOUS },
    testLog: false,
  });
  const speakSequence = vi.spyOn(engine, 'speakSequence');
  const keepRef: { current: KeepColoring | null } = { current: null };
  const exit = vi.fn<() => void>();
  const rendered = render(
    <SessionProvider store={store}>
      <AudioProvider engine={engine}>
        <ParentGateProvider>
          <FieldGuide
            profile={profile}
            exit={exit}
            keepRef={keepRef}
            initialTopicId={initialTopicId}
            initialLessonId={initialLessonId}
            catalog={options.catalog}
            accessOverride={{
              ...(options.hiddenModules !== undefined ? { hiddenModules: options.hiddenModules } : {}),
              ...(options.openedRestricted !== undefined ? { openedRestricted: options.openedRestricted } : {}),
            }}
            now={() => new Date(2026, 11, 1)}
          />
        </ParentGateProvider>
      </AudioProvider>
    </SessionProvider>,
  );
  return { ...rendered, speakSequence, exit, store, journalState };
}

describe('Field Guide restriction gate across every route and reader', () => {
  it('registers all direct-address routes and parses safe search params', () => {
    const routePaths = routes.map((route): unknown => ('path' in route.options ? route.options.path : undefined));
    expect(routePaths).toEqual([GUIDE_PATH, '/guide/$topicId', '/guide/$topicId/$lessonId']);
    expect(GUIDE_TOPIC_PATH('anatomy')).toBe('/guide/anatomy');
    expect(GUIDE_LESSON_PATH('anatomy', 'five-senses-band-3-5')).toBe('/guide/anatomy/five-senses-band-3-5');
    expect(parseGuideSearch({ topic: 'anatomy', lesson: 'five-senses-band-3-5' })).toEqual({
      topic: 'anatomy',
      lesson: 'five-senses-band-3-5',
    });
    expect(parseGuideSearch({ topic: '../bad', lesson: 'bad/id' })).toEqual({});
  });

  it('walks every real catalog lesson and proves no restricted lesson is reachable by any younger band', () => {
    const restricted = modules.flatMap((topic) =>
      topic.lessons
        .filter((lesson) => lesson.restrictedTo !== undefined || lesson.parentOpens === true)
        .map((lesson) => ({ topic, lesson })),
    );
    expect(restricted.length).toBeGreaterThanOrEqual(1);

    for (const band of BANDS) {
      for (const { topic, lesson } of restricted) {
        const access = { band, openedRestricted: [] };
        const allowed = isLessonAllowed(lesson, access);
        if (allowed) continue;

        // Every reader must deny it even when every other lesson in the topic is completed.
        const allIds = topic.lessons.map((l) => l.id);
        expect(visibleLessonsForTopic(topic, access, allIds).map((l) => l.id)).not.toContain(lesson.id);
        expect(resolveDirectLesson(modules, topic.id, lesson.id, access, allIds)).toBeNull();
        expect(canReplayLesson(modules, lesson.id, access, allIds)).toBe(false);
        expect(searchLessons(modules, lesson.title.text, access, allIds).map((h) => h.lesson.id)).not.toContain(
          lesson.id,
        );
        expect(visibleCompletedLessons(modules, allIds, access).map((e) => e.lesson.id)).not.toContain(lesson.id);
        const journal = {
          ...journalDocument.defaults().state,
          completed: [lesson.id],
          days: { [lesson.id]: '2026-10-01' },
        };
        expect(pickWarmup(modules, journal, access, new Date(2026, 11, 1))).toBeNull();
      }
    }
  });

  it.each(['band-3-5', 'band-6-8', 'band-9-12', 'band-13-17'] as const)(
    'never exposes an unopened parentOpens restricted lesson by direct address or notes for %s',
    async (band) => {
      const catalog = catalogWithParentOpenedLesson();
      const access = { band, openedRestricted: [] as string[] };
      const topic = catalog[0];
      if (topic === undefined) throw new Error('Missing topic');

      // Direct address to the restricted lesson silently falls back to the topic screen, never mentioning it.
      const mounted = await mountDirect(band, 'anatomy', 'bodies-change-band-9-12', {
        catalog,
        openedRestricted: [],
      });
      await waitFor(() => expect(mounted.container.querySelector('[data-view="topic"]')).not.toBeNull());
      expect(mounted.container.textContent).not.toContain(SECRET_TITLE);
      const spokenText = mounted.speakSequence.mock.calls.flatMap(([handles]) => handles.map((h) => h.text)).join(' ');
      expect(spokenText).not.toContain(SECRET_TITLE);

      // Even if a parent opens it, younger bands stay locked while 9-12 and 13-17 open.
      const withParentOpen = resolveDirectLesson(
        catalog,
        'anatomy',
        'bodies-change-band-9-12',
        { band, openedRestricted: ['bodies-change-band-9-12'] },
        [],
      );
      expect(withParentOpen !== null).toBe(band === 'band-9-12' || band === 'band-13-17');

      // ParentNotes hides it too when disallowed.
      cleanup();
      const notes = render(
        <SessionProvider store={mounted.store}>
          <ParentNotes
            journal={{
              ...journalDocument.defaults().state,
              completed: ['five-senses-band-3-5', 'bodies-change-band-9-12'],
            }}
            update={(j) => j}
            catalog={catalog}
            access={access}
          />
        </SessionProvider>,
      );
      expect(notes.container.textContent).not.toContain(SECRET_TITLE);

      // Unavailable lesson never counts toward finishing the topic.
      const expectedFinished = band === 'band-9-12' || band === 'band-13-17';
      expect(isTopicFinished(topic, access, ['organs-band-9-12'])).toBe(expectedFinished);
    },
  );

  it('blocks direct address to a hidden topic and reports Field Guide hidden when every topic is hidden', async () => {
    const hiddenAccess = buildLessonAccess({ band: 'band-6-8', hiddenModules: ['anatomy'] });
    expect(resolveDirectTopic(modules, 'anatomy', hiddenAccess)).toBeNull();
    expect(visibleTopics(modules, hiddenAccess).map((t) => t.id)).not.toContain('anatomy');
    expect(isFieldGuideHidden([...TOPIC_IDS])).toBe(true);

    const mounted = await mountDirect('band-6-8', 'anatomy', 'skeleton-band-6-8', {
      hiddenModules: ['anatomy'],
    });
    await waitFor(() => expect(mounted.container.querySelector('[data-view="shelf"]')).not.toBeNull());
    expect(mounted.container.querySelector('[data-key="anatomy"]')).toBeNull();
  });
});
