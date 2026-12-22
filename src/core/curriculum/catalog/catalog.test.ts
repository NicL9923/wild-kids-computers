import { describe, expect, it } from 'vitest';
import { BANDS, type Band } from '../../bands.ts';
import { t } from '../../strings/defineStrings.ts';
import { FIELD_GUIDE_GLYPHS, isCatalogIconId, isEmojiId } from './icons.ts';
import { modules } from './index.ts';
import { catalogSchema } from './schema.ts';
import { strings, topics } from './strings.ts';

const topicIds = [
  'anatomy',
  'careers',
  'drawing',
  'coding',
  'geography',
  'space',
  'government',
  'money',
  'music',
  'time',
  'health',
  'practical-life',
  'home-economics',
  'soft-skills',
  'motion',
  'milestones',
  'capstones',
  'life-skills',
];

const milestones: Record<Band, string[]> = {
  'band-3-5': ['shape-hunt', 'taste-journal', 'bedtime-checklist'],
  'band-6-8': ['birdhouse', 'garden', 'sewn-pouch', 'cooking', 'neighborhood-map'],
  'band-9-12': ['allowance-budget', 'repair', 'coded-game', 'sewn-plush', 'family-tree', 'career-day'],
};

const capstones = ['tiny-business', 'family-event', 'garden-to-table', 'permanent-build', 'big-creative-project'];

describe('field guide catalog', () => {
  it.each(BANDS)('offers the full guide and the right projects for %s', (band) => {
    const available = modules.map(({ id, lessons }) => ({
      id,
      lessons: lessons.filter((lesson) => lesson.band === band).map((lesson) => lesson.id),
    }));
    expect(available.filter(({ lessons }) => lessons.length > 0).map(({ id }) => id)).toEqual(topicIds);
    expect(available.find(({ id }) => id === 'milestones')?.lessons).toEqual(
      milestones[band].map((id) => `${id}-${band}`),
    );
    expect(available.find(({ id }) => id === 'capstones')?.lessons).toEqual(capstones.map((id) => `${id}-${band}`));
  });

  it('registers every prompt and spoken choice in the single discovered catalog', () => {
    const handles = modules.flatMap((topic) => [
      topic.title,
      ...topic.lessons.flatMap((lesson) => [
        lesson.title,
        lesson.demo,
        lesson.question,
        ...lesson.choices.map(({ label }) => label),
        lesson.because,
        lesson.practice,
      ]),
    ]);
    expect(new Set(handles)).toEqual(new Set(Object.values(strings)));
    expect(handles.filter((handle) => handle.kind !== 'spoken' || !handle.speech.trim())).toEqual([]);
  });

  it('pairs every picture with its own words and preserves the authored answer through voice lookup', () => {
    const displayed = modules.map(({ id, title, icon, lessons }) => ({
      id,
      icon,
      title: t(title),
      lessons: lessons.map((lesson) => {
        const allow: Record<string, unknown> = {};
        if (lesson.title.allow.length) allow.title = [...lesson.title.allow];
        if (lesson.demo.allow.length) allow.demo = [...lesson.demo.allow];
        if (lesson.question.allow.length) allow.question = [...lesson.question.allow];
        if (lesson.because.allow.length) allow.because = [...lesson.because.allow];
        if (lesson.practice.allow.length) allow.practice = [...lesson.practice.allow];
        const choiceAllows = Object.fromEntries(
          lesson.choices.flatMap(({ label }, index) => (label.allow.length ? [[String(index), [...label.allow]]] : [])),
        );
        if (Object.keys(choiceAllows).length) allow.choices = choiceAllows;
        return {
          id: lesson.id,
          band: lesson.band,
          title: t(lesson.title),
          ...(lesson.demoIcon ? { demoIcon: lesson.demoIcon } : {}),
          demo: t(lesson.demo),
          question: t(lesson.question),
          choices: lesson.choices.map(({ icon: picture, label }) => [picture, t(label)]),
          answer: lesson.answer,
          because: t(lesson.because),
          practice: t(lesson.practice),
          ...(Object.keys(allow).length ? { allow } : {}),
        };
      }),
    }));
    expect(displayed).toEqual(topics);
  });
  it('keeps glyph IDs disjoint from bundled emoji IDs, uses only valid catalog icons, and avoids spoiler demo icons', () => {
    const overlapping = FIELD_GUIDE_GLYPHS.filter((glyph) => isEmojiId(glyph));
    expect(overlapping).toEqual([]);
    for (const topic of modules) {
      expect(isCatalogIconId(topic.icon)).toBe(true);
      for (const lesson of topic.lessons) {
        const resolvedDemoIcon = lesson.demoIcon ?? topic.icon;
        expect(isCatalogIconId(resolvedDemoIcon)).toBe(true);
        const answer = lesson.choices[lesson.answer];
        expect(resolvedDemoIcon, `${topic.id}/${lesson.id}`).not.toBe(answer?.icon);
        for (const choice of lesson.choices) {
          expect(isCatalogIconId(choice.icon)).toBe(true);
        }
      }
    }
  });

  it('uses every declared field guide glyph in at least one topic, demoIcon, or choice', () => {
    const used = new Set<string>();
    for (const topic of modules) {
      used.add(topic.icon);
      for (const lesson of topic.lessons) {
        if (lesson.demoIcon) used.add(lesson.demoIcon);
        for (const choice of lesson.choices) used.add(choice.icon);
      }
    }
    const unused = FIELD_GUIDE_GLYPHS.filter((glyph) => !used.has(glyph));
    expect(unused).toEqual([]);
  });
});

describe('authoring errors', () => {
  const example = {
    id: 'anatomy',
    title: 'Example',
    icon: 'map',
    lessons: BANDS.map((band) => ({
      id: `lesson-${band}`,
      band,
      title: 'Animals',
      demo: 'A duck quacks.',
      question: 'Who quacks?',
      choices: [
        ['dog', 'Dog'],
        ['duck', 'Duck'],
        ['cat', 'Cat'],
      ],
      answer: 1,
      because: 'Ducks quack.',
      practice: 'Draw a duck.',
    })),
  };

  it.each([
    ['missing catalog', null, [], 'invalid_type'],
    ['empty catalog', [], [], 'too_small'],
    ['bad topic ID', [{ ...example, id: 'Bad ID' }], [0, 'id'], 'invalid_value'],
    ['topic outside the frozen set', [{ ...example, id: 'dinosaurs' }], [0, 'id'], 'invalid_value'],
    ['raw unicode emoji', [{ ...example, icon: '🗺️' }], [0, 'icon'], 'custom'],
    ['two pictures', [{ ...example, icon: '🐶🦆' }], [0, 'icon'], 'custom'],
    ['unknown icon ID', [{ ...example, icon: 'not-a-bundled-icon' }], [0, 'icon'], 'custom'],
    ['plain text for a picture', [{ ...example, icon: 'd' }], [0, 'icon'], 'custom'],
    ['missing age band', [{ ...example, lessons: example.lessons.slice(1) }], [0, 'lessons'], 'custom'],
    ['duplicate topic', [example, example], [1, 'id'], 'custom'],
    ['reused lesson in another topic', [example, { ...example, id: 'careers' }], [1, 'lessons', 0, 'id'], 'custom'],
  ] as const)('rejects %s', (_case, input, path, code) => {
    const result = catalogSchema.safeParse(input);
    expect(result.error?.issues ?? []).toContainEqual(expect.objectContaining({ path, code }));
  });

  it.each([
    ['bad lesson ID', { id: 'Bad ID-band-3-5' }, ['id'], 'custom'],
    ['conflicting band in lesson ID', { id: 'different-band-9-12' }, ['id'], 'custom'],
    ['unknown age band', { band: 'band-0-2' }, ['band'], 'invalid_value'],
    ['blank demo', { demo: ' ' }, ['demo'], 'too_small'],
    ['raw unicode demo icon', { demoIcon: '🗺️' }, ['demoIcon'], 'custom'],
    ['unknown demo icon', { demoIcon: 'not-a-bundled-icon' }, ['demoIcon'], 'custom'],
    ['missing because', { because: undefined }, ['because'], 'invalid_type'],
    ['missing practice', { practice: undefined }, ['practice'], 'invalid_type'],
    [
      'blank label',
      {
        choices: [
          ['duck', ' '],
          ['dog', 'Dog'],
          ['cat', 'Cat'],
        ],
      },
      ['choices', 0, 1],
      'too_small',
    ],
    [
      'raw unicode choice icon',
      {
        choices: [
          ['🦆', 'Duck'],
          ['dog', 'Dog'],
          ['cat', 'Cat'],
        ],
      },
      ['choices', 0, 0],
      'custom',
    ],
    [
      'unknown choice icon',
      {
        choices: [
          ['unknown-icon', 'Duck'],
          ['dog', 'Dog'],
          ['cat', 'Cat'],
        ],
      },
      ['choices', 0, 0],
      'custom',
    ],
    ['one choice', { choices: [['duck', 'Duck']], answer: 0 }, ['choices'], 'too_small'],
    [
      'two choices, which a guess gets half the time',
      {
        choices: [
          ['duck', 'Duck'],
          ['dog', 'Dog'],
        ],
      },
      ['choices'],
      'too_small',
    ],
    [
      'same picture',
      {
        choices: [
          ['dog', 'Dog'],
          ['cat', 'Cat'],
          ['dog', 'Puppy'],
        ],
      },
      ['choices'],
      'custom',
    ],
    [
      'same spoken label',
      {
        choices: [
          ['duck', 'Duck'],
          ['dog', ' duck '],
          ['cat', 'Cat'],
        ],
      },
      ['choices'],
      'custom',
    ],
    ['negative answer', { answer: -1 }, ['answer'], 'too_small'],
    ['fractional answer', { answer: 0.5 }, ['answer'], 'invalid_type'],
    ['answer past the last choice', { answer: 3 }, ['answer'], 'custom'],
    ['empty allow map', { allow: {} }, ['allow'], 'custom'],
    [
      'empty allow choices alongside another allow field',
      { allow: { demo: ['star'], choices: {} } },
      ['allow', 'choices'],
      'custom',
    ],
    ['empty allow list', { allow: { demo: [] } }, ['allow', 'demo'], 'too_small'],
    ['unknown content rule', { allow: { demo: ['not-a-rule'] } }, ['allow', 'demo', 0], 'custom'],
    ['duplicate content rule', { allow: { demo: ['star', 'star'] } }, ['allow', 'demo'], 'custom'],
    ['allow choice index past last choice', { allow: { choices: { '3': ['star'] } } }, ['allow', 'choices'], 'custom'],
    [
      'non-numeric allow choice key',
      { allow: { choices: { first: ['star'] } } },
      ['allow', 'choices', 'first'],
      'invalid_key',
    ],
  ] as const)('rejects %s', (_case, change, path, code) => {
    const lessons = [{ ...example.lessons[0], ...change }, ...example.lessons.slice(1)];
    const result = catalogSchema.safeParse([{ ...example, lessons }]);
    expect(result.error?.issues ?? []).toContainEqual(
      expect.objectContaining({ path: [0, 'lessons', 0, ...path], code }),
    );
  });
});
