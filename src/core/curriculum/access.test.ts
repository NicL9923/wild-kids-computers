import { describe, expect, it } from 'vitest';
import { defineStrings } from '../strings/defineStrings.ts';
import {
  canReplayLesson,
  GROWABLE_TOPICS,
  isFieldGuideHidden,
  isLessonAllowed,
  isTopicFinished,
  isTopicHidden,
  nextBand,
  resolveDirectLesson,
  resolveDirectTopic,
  searchLessons,
  visibleCompletedLessons,
  visibleLessonsForTopic,
  visibleTopics,
} from './access.ts';
import { buildTopic, topicStringSpecs } from './catalog/buildTopic.ts';
import { modules } from './catalog/index.ts';
import { topicSchema } from './catalog/schema.ts';
import { TOPIC_IDS } from './topicIds.ts';

function makeRestrictedTopic() {
  const raw = topicSchema.parse({
    id: 'anatomy',
    title: 'Anatomy',
    icon: 'bone',
    lessons: [
      {
        id: 'senses-band-3-5',
        band: 'band-3-5',
        title: 'Senses',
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
        id: 'bones-band-6-8',
        band: 'band-6-8',
        title: 'Bones',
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
        id: 'muscles-extra-band-6-8',
        band: 'band-6-8',
        title: 'Muscles',
        demoIcon: 'person',
        demo: 'Muscles pull.',
        question: 'What pulls?',
        choices: [
          ['arm', 'Muscle'],
          ['bone', 'Bone'],
          ['tooth', 'Tooth'],
        ],
        answer: 0,
        because: 'Muscles pull.',
        practice: 'Bend your arm.',
      },
      {
        id: 'restricted-growth-band-6-8',
        band: 'band-6-8',
        restrictedTo: 'band-6-8',
        title: 'Locked for young',
        demoIcon: 'heart',
        demo: 'Only six and up.',
        question: 'Who sees this?',
        choices: [
          ['child', 'Older kids'],
          ['baby', 'Babies'],
          ['dog', 'Dogs'],
        ],
        answer: 0,
        because: 'Only six and up.',
        practice: 'Talk with a grown-up.',
      },
      {
        id: 'organs-open-band-9-12',
        band: 'band-9-12',
        title: 'Organs',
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
        id: 'growing-up-band-9-12',
        band: 'band-9-12',
        restrictedTo: 'band-9-12',
        parentOpens: true,
        title: 'Growing body',
        demoIcon: 'person',
        demo: 'Bodies change as children grow up.',
        question: 'Who can answer questions about growing up?',
        choices: [
          ['person', 'A trusted grown-up'],
          ['teddy-bear', 'A toy'],
          ['dog', 'A puppy'],
        ],
        answer: 0,
        because: 'A trusted grown-up can answer questions.',
        practice: 'Talk with a parent.',
      },
    ],
  });
  const str = defineStrings('test-restricted-anatomy', topicStringSpecs(raw));
  return buildTopic(raw, str);
}

describe('Field Guide restriction gate and topic growth', () => {
  const topic = makeRestrictedTopic();

  it('enforces restrictedTo before openedRestricted, so moving down a band locks at once', () => {
    const growing = topic.lessons.find((l) => l.id === 'growing-up-band-9-12');
    if (growing === undefined) throw new Error('Missing fixture');

    // Younger band: locked even if openedRestricted still contains its ID.
    expect(isLessonAllowed(growing, { band: 'band-3-5', openedRestricted: [growing.id] })).toBe(false);
    expect(isLessonAllowed(growing, { band: 'band-6-8', openedRestricted: [growing.id] })).toBe(false);

    // 9-12 without parent unlock: still locked.
    expect(isLessonAllowed(growing, { band: 'band-9-12', openedRestricted: [] })).toBe(false);
    expect(isLessonAllowed(growing, { band: 'band-13-17', openedRestricted: [] })).toBe(false);

    // 9-12 and 13-17 WITH parent unlock: open.
    expect(isLessonAllowed(growing, { band: 'band-9-12', openedRestricted: [growing.id] })).toBe(true);
    expect(isLessonAllowed(growing, { band: 'band-13-17', openedRestricted: [growing.id] })).toBe(true);
  });

  it('never counts unavailable lessons toward finishing a topic', () => {
    // For band-9-12 without opening growing-up-band-9-12, finishing organs-open-band-9-12 finishes the topic!
    expect(isTopicFinished(topic, { band: 'band-9-12' }, ['organs-open-band-9-12'])).toBe(true);

    // Once a parent opens growing-up-band-9-12, the child has not finished it yet.
    expect(
      isTopicFinished(topic, { band: 'band-9-12', openedRestricted: ['growing-up-band-9-12'] }, [
        'organs-open-band-9-12',
      ]),
    ).toBe(false);
    expect(
      isTopicFinished(topic, { band: 'band-9-12', openedRestricted: ['growing-up-band-9-12'] }, [
        'organs-open-band-9-12',
        'growing-up-band-9-12',
      ]),
    ).toBe(true);
  });

  it('grows a growable topic one lesson at a time, one band up at most, never offering restricted lessons', () => {
    // Before finishing band-3-5: only band-3-5 lessons appear.
    expect(visibleLessonsForTopic(topic, { band: 'band-3-5' }, []).map((l) => l.id)).toEqual(['senses-band-3-5']);

    // After finishing band-3-5: offers FIRST unrestricted band-6-8 lesson only.
    expect(visibleLessonsForTopic(topic, { band: 'band-3-5' }, ['senses-band-3-5']).map((l) => l.id)).toEqual([
      'senses-band-3-5',
      'bones-band-6-8',
    ]);

    // After finishing bones-band-6-8: offers muscles-extra-band-6-8 (the second unrestricted 6-8 lesson).
    expect(
      visibleLessonsForTopic(topic, { band: 'band-3-5' }, ['senses-band-3-5', 'bones-band-6-8']).map((l) => l.id),
    ).toEqual(['senses-band-3-5', 'bones-band-6-8', 'muscles-extra-band-6-8']);

    // After finishing ALL unrestricted 6-8 lessons: STILL never offers restricted-growth-band-6-8 AND never jumps to 9-12!
    expect(
      visibleLessonsForTopic(topic, { band: 'band-3-5' }, [
        'senses-band-3-5',
        'bones-band-6-8',
        'muscles-extra-band-6-8',
      ]).map((l) => l.id),
    ).toEqual(['senses-band-3-5', 'bones-band-6-8', 'muscles-extra-band-6-8']);
  });

  it('never grows parent-only topics such as life-skills or money', () => {
    const lifeSkills = modules.find((t) => t.id === 'life-skills');
    const money = modules.find((t) => t.id === 'money');
    if (!lifeSkills || !money) throw new Error('Missing topics');
    expect(GROWABLE_TOPICS.has('life-skills')).toBe(false);
    expect(GROWABLE_TOPICS.has('money')).toBe(false);

    const ls35 = lifeSkills.lessons.filter((l) => l.band === 'band-3-5' && l.parentOpens !== true).map((l) => l.id);
    expect(visibleLessonsForTopic(lifeSkills, { band: 'band-3-5' }, ls35).map((l) => l.id)).toEqual(ls35);

    const money35 = money.lessons.filter((l) => l.band === 'band-3-5').map((l) => l.id);
    expect(visibleLessonsForTopic(money, { band: 'band-3-5' }, money35).map((l) => l.id)).toEqual(money35);
  });

  it('shuts a parent-opened lesson made for a younger age, even if its ID was left in the saved list', () => {
    const lesson = {
      id: 'private-parts-band-3-5',
      band: 'band-3-5',
      restrictedTo: 'band-3-5',
      parentOpens: true,
    } as const;
    const openedRestricted = [lesson.id];
    expect(isLessonAllowed(lesson, { band: 'band-3-5', openedRestricted })).toBe(true);
    expect(isLessonAllowed(lesson, { band: 'band-6-8', openedRestricted })).toBe(false);
    expect(isLessonAllowed(lesson, { band: 'band-13-17', openedRestricted })).toBe(false);
  });

  it('blocks direct address, replay, search, and completed views for restricted or hidden lessons', () => {
    const allTopics = [topic];

    // Direct address blocked for younger bands and unopened 9-12.
    expect(resolveDirectLesson(allTopics, 'anatomy', 'growing-up-band-9-12', { band: 'band-6-8' }, [])).toBeNull();
    expect(
      resolveDirectLesson(
        allTopics,
        'anatomy',
        'growing-up-band-9-12',
        { band: 'band-6-8', openedRestricted: ['growing-up-band-9-12'] },
        [],
      ),
    ).toBeNull();
    expect(resolveDirectLesson(allTopics, 'anatomy', 'growing-up-band-9-12', { band: 'band-9-12' }, [])).toBeNull();
    expect(
      resolveDirectLesson(
        allTopics,
        'anatomy',
        'growing-up-band-9-12',
        { band: 'band-9-12', openedRestricted: ['growing-up-band-9-12'] },
        [],
      )?.lesson.id,
    ).toBe('growing-up-band-9-12');

    // Search and replay enforce the same gate.
    expect(searchLessons(allTopics, 'growing', { band: 'band-9-12' }, [])).toEqual([]);
    expect(
      searchLessons(allTopics, 'growing', { band: 'band-9-12', openedRestricted: ['growing-up-band-9-12'] }, []).map(
        (h) => h.lesson.id,
      ),
    ).toEqual(['growing-up-band-9-12']);
    expect(canReplayLesson(allTopics, 'growing-up-band-9-12', { band: 'band-9-12' }, ['growing-up-band-9-12'])).toBe(
      false,
    );

    // Completed view excludes restricted lesson if child was moved down a band.
    expect(
      visibleCompletedLessons(allTopics, ['senses-band-3-5', 'growing-up-band-9-12'], {
        band: 'band-6-8',
        openedRestricted: ['growing-up-band-9-12'],
      }).map((entry) => entry.lesson.id),
    ).toEqual(['senses-band-3-5']);
  });

  it('hides individual topics and marks the whole Field Guide hidden when every topic is hidden', () => {
    expect(isTopicHidden('anatomy', { places: [], topics: ['anatomy'] })).toBe(true);
    expect(isTopicHidden('anatomy', { places: ['field-guide'], topics: [] })).toBe(true);
    expect(isTopicHidden('space', { places: [], topics: ['anatomy'] })).toBe(false);

    expect(
      visibleTopics(modules, { hiddenModules: { places: [], topics: ['anatomy', 'space'] } }).map((t) => t.id),
    ).not.toContain('anatomy');
    expect(resolveDirectTopic(modules, 'anatomy', { hiddenModules: { places: [], topics: ['anatomy'] } })).toBeNull();

    expect(isFieldGuideHidden({ places: [], topics: ['anatomy'] })).toBe(false);
    expect(isFieldGuideHidden({ places: ['field-guide'], topics: [] })).toBe(true);
    expect(isFieldGuideHidden({ places: [], topics: [...TOPIC_IDS] })).toBe(true);
  });

  it('steps nextBand up one band at a time and stops at band-13-17', () => {
    expect(nextBand('band-3-5')).toBe('band-6-8');
    expect(nextBand('band-6-8')).toBe('band-9-12');
    expect(nextBand('band-9-12')).toBe('band-13-17');
    expect(nextBand('band-13-17')).toBeNull();
  });
});
