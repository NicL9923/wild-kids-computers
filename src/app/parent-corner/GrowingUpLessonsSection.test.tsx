// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BANDS, servesBand } from '../../core/bands.ts';
import { isLessonAllowed } from '../../core/curriculum/access.ts';
import { buildTopic, topicStringSpecs, type Topic } from '../../core/curriculum/catalog/buildTopic.ts';
import { modules } from '../../core/curriculum/catalog/index.ts';
import type { RawTopic } from '../../core/curriculum/catalog/schema.ts';
import { settingsDocument, type Profile, type Settings } from '../../core/storage/schemas.ts';
import {
  clearLocaleOverlay,
  defineStrings,
  setActiveLocale,
  setLocaleOverlay,
} from '../../core/strings/defineStrings.ts';
import { spanishOverlay } from '../../registry/spanishBundle.ts';
import { GrowingUpLessonsSection } from './GrowingUpLessonsSection.tsx';
import { extractLessonFullText, parentOpenedLessons, toggleRestrictedLesson } from './restrictedLessons.ts';
import { strings } from './strings.ts';

afterEach(() => {
  cleanup();
  setActiveLocale('en');
  clearLocaleOverlay('es');
});

const rawFixtureTopic: RawTopic = {
  id: 'anatomy',
  title: 'Anatomy',
  icon: 'bone',
  lessons: [
    {
      id: 'ordinary-senses-band-3-5',
      band: 'band-3-5',
      title: 'Five senses',
      demoIcon: 'eye',
      demo: 'Eyes see and ears hear.',
      question: 'What hears a bird?',
      choices: [
        ['ear', 'Ears'],
        ['nose', 'Nose'],
        ['eye', 'Eyes'],
      ],
      answer: 0,
      because: 'Ears catch sound.',
      practice: 'Listen together outside.',
    },
    {
      id: 'growing-bodies-band-9-12',
      band: 'band-9-12',
      restrictedTo: 'band-9-12',
      parentOpens: true,
      title: 'How bodies grow and change',
      demoIcon: 'person',
      steps: [
        {
          kind: 'say',
          icon: 'person',
          text: 'Bodies change steadily during preteen and teen years at their own pace.',
          role: 'intro',
        },
        {
          kind: 'choose',
          prompt: 'Who is a good person to ask when you have questions about growing up?',
          choices: [
            { icon: 'person', label: 'A trusted adult or doctor' },
            { icon: 'phone', label: 'A stranger online' },
            { icon: 'book', label: 'Nobody at all' },
          ],
          answer: 0,
          because: 'A trusted adult or doctor gives accurate, calm answers.',
        },
      ],
      because: 'Every body grows on its own schedule.',
      practice: 'Talk with a trusted grown-up whenever a question comes up.',
    },
  ],
};

const fixtureStrings = defineStrings('test-growing-up-fixture', topicStringSpecs(rawFixtureTopic));
const fixtureTopics: readonly Topic[] = [buildTopic(rawFixtureTopic, fixtureStrings)];
const restrictedLesson = fixtureTopics[0]?.lessons.find((lesson) => lesson.id === 'growing-bodies-band-9-12');
if (restrictedLesson === undefined) throw new Error('Expected fixture restricted lesson.');

/** Every spoken line held anywhere inside a lesson, found without knowing its shape. */
function spokenIn(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return [];
  if (Reflect.get(value, 'kind') === 'spoken') return [String(Reflect.get(value, 'text')).trim()];
  return Object.values(value).flatMap(spokenIn);
}

const makeProfile = (band: Profile['band']): Profile => ({
  id: `child-${band}`,
  avatarId: 'fox',
  colorId: 'sky',
  band,
});

const sectionFor = (band: Profile['band'], openedRestricted: string[] = [], topics?: readonly Topic[]) => (
  <GrowingUpLessonsSection
    profile={makeProfile(band)}
    settings={{ ...settingsDocument.defaults(), openedRestricted }}
    onChange={vi.fn<(update: Partial<Settings>) => void>()}
    {...(topics !== undefined ? { topics } : {})}
  />
);
const listedIds = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-restricted-lesson]')].map((row) => row.getAttribute('data-restricted-lesson'));

describe('restrictedLessons helpers', () => {
  it('extracts only parentOpens lessons and collects every spoken paragraph in order', () => {
    const items = parentOpenedLessons(fixtureTopics);
    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe('growing-bodies-band-9-12');
    expect(items[0]?.restrictedTo).toBe('band-9-12');
    const paragraphs = extractLessonFullText(restrictedLesson);
    expect(paragraphs).toContain('Bodies change steadily during preteen and teen years at their own pace.');
    expect(paragraphs).toContain('Who is a good person to ask when you have questions about growing up?');
    expect(paragraphs).toContain('A trusted adult or doctor gives accurate, calm answers.');
    expect(paragraphs).toContain('Talk with a trusted grown-up whenever a question comes up.');
  });

  it('leaves out nothing a child would hear, in any lesson of the guide', () => {
    for (const lesson of [restrictedLesson, ...modules.flatMap((topic) => topic.lessons)]) {
      const read = new Set(extractLessonFullText(lesson));
      const missing = spokenIn({ ...lesson, title: undefined }).filter((text) => !read.has(text));
      expect(missing, lesson.id).toEqual([]);
    }
  });

  it('toggles lesson IDs cleanly without duplicates', () => {
    expect(toggleRestrictedLesson([], 'growing-bodies-band-9-12', true)).toEqual(['growing-bodies-band-9-12']);
    expect(toggleRestrictedLesson(['growing-bodies-band-9-12'], 'growing-bodies-band-9-12', true)).toEqual([
      'growing-bodies-band-9-12',
    ]);
    expect(toggleRestrictedLesson(['growing-bodies-band-9-12'], 'growing-bodies-band-9-12', false)).toEqual([]);
  });
});

describe('GrowingUpLessonsSection', () => {
  it('stays hidden when no parent-opened lessons exist in the catalog', () => {
    const { container } = render(
      <GrowingUpLessonsSection
        profile={makeProfile('band-9-12')}
        settings={settingsDocument.defaults()}
        onChange={vi.fn<(update: Partial<Settings>) => void>()}
        topics={[]}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it.each(['band-3-5', 'band-6-8'] as const)('shows nothing to %s when every lesson is for older children', (band) => {
    const { container } = render(sectionFor(band, [], fixtureTopics));
    expect(container.firstChild).toBeNull();
  });

  it.each(BANDS)('lists the real lessons made for %s, all off, and none for another age', (band) => {
    const { container } = render(sectionFor(band));
    const expected = modules
      .flatMap((topic) => topic.lessons)
      .filter((lesson) => lesson.parentOpens === true && servesBand([lesson.band], band))
      .map((lesson) => lesson.id);
    expect(expected.length).toBeGreaterThanOrEqual(2);
    expect(new Set(listedIds(container))).toEqual(new Set(expected));
    expect(screen.queryAllByRole('switch', { checked: true })).toEqual([]);
  });

  it('puts each lesson under the topic where the child will find it', () => {
    render(sectionFor('band-9-12'));
    expect(
      within(screen.getByRole('region', { name: 'Anatomy' })).getByRole('switch', {
        name: 'The female reproductive system',
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Life skills' })).getByRole('switch', { name: 'Checkups as you grow' }),
    ).toBeTruthy();
  });

  it('keeps the switch for a lesson still on from a younger band, so it can be turned off', () => {
    const { container } = render(sectionFor('band-6-8', ['private-parts-band-3-5']));
    expect(listedIds(container)).toContain('private-parts-band-3-5');
    expect(listedIds(container)).not.toContain('doctor-checkup-band-3-5');
    expect(screen.getByRole('switch', { name: 'Private parts', checked: true })).toBeTruthy();
  });

  it('never lists an opened lesson to a child who moved below its age', () => {
    const { container } = render(sectionFor('band-6-8', ['male-anatomy-band-13-17']));
    expect(listedIds(container)).not.toContain('male-anatomy-band-13-17');
  });

  it.each(['band-9-12', 'band-13-17'] as const)(
    'requires reading full text before turning on for %s, and turns off immediately',
    (band) => {
      let current: Settings = settingsDocument.defaults();
      const onChange = vi.fn<(update: Partial<Settings>) => void>((update) => {
        current = { ...current, ...update };
      });
      const profile = makeProfile(band);
      const { rerender } = render(
        <GrowingUpLessonsSection profile={profile} settings={current} onChange={onChange} topics={fixtureTopics} />,
      );

      // Starts off and blocked by F2's gate.
      expect(isLessonAllowed(restrictedLesson, { band, openedRestricted: current.openedRestricted })).toBe(false);
      const sw = screen.getByRole('switch', { name: 'How bodies grow and change' });
      expect(sw.getAttribute('aria-checked')).toBe('false');

      // Clicking the switch while off opens the full-text dialog WITHOUT turning it on.
      fireEvent.click(sw);
      expect(onChange).not.toHaveBeenCalled();
      const dialog = screen.getByRole('dialog', { name: 'How bodies grow and change' });
      expect(
        within(dialog).getByText('Bodies change steadily during preteen and teen years at their own pace.'),
      ).toBeTruthy();
      expect(within(dialog).getByText('Talk with a trusted grown-up whenever a question comes up.')).toBeTruthy();

      const turnOnButton = within(dialog).getByRole<HTMLButtonElement>('button', {
        name: strings.growingUpTurnOn.text,
      });
      expect(turnOnButton.disabled).toBe(true);

      // Checking confirmation unlocks Turn on.
      fireEvent.click(within(dialog).getByLabelText(strings.growingUpReadConfirm.text));
      expect(turnOnButton.disabled).toBe(false);
      fireEvent.click(turnOnButton);

      expect(onChange).toHaveBeenCalledWith({ openedRestricted: ['growing-bodies-band-9-12'] });
      expect(isLessonAllowed(restrictedLesson, { band, openedRestricted: current.openedRestricted })).toBe(true);
      // A younger child or another child with default settings stays locked.
      expect(isLessonAllowed(restrictedLesson, { band: 'band-6-8', openedRestricted: current.openedRestricted })).toBe(
        false,
      );
      expect(isLessonAllowed(restrictedLesson, { band, openedRestricted: [] })).toBe(false);

      // Re-render with updated settings: turning off via the switch works immediately with no dialog.
      rerender(
        <GrowingUpLessonsSection profile={profile} settings={current} onChange={onChange} topics={fixtureTopics} />,
      );
      const onSwitch = screen.getByRole('switch', { name: 'How bodies grow and change' });
      expect(onSwitch.getAttribute('aria-checked')).toBe('true');
      fireEvent.click(onSwitch);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(onChange).toHaveBeenLastCalledWith({ openedRestricted: [] });
      expect(isLessonAllowed(restrictedLesson, { band, openedRestricted: current.openedRestricted })).toBe(false);
    },
  );

  it('renders Spanish copy when Spanish locale is active', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    render(sectionFor('band-6-8'));
    expect(screen.getByRole('heading', { name: 'Lecciones sobre el cuerpo y crecer' })).toBeTruthy();
  });
});
