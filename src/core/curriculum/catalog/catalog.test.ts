import { describe, expect, it } from 'vitest';
import { CORE_BANDS, type VisualBand } from '../../bands.ts';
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

const milestones: Record<VisualBand, string[]> = {
  'band-3-5': ['shape-hunt', 'taste-journal', 'bedtime-checklist'],
  'band-6-8': ['birdhouse', 'garden', 'sewn-pouch', 'cooking', 'neighborhood-map'],
  'band-9-12': ['allowance-budget', 'repair', 'coded-game', 'sewn-plush', 'family-tree', 'career-day'],
};

const capstones = ['tiny-business', 'family-event', 'garden-to-table', 'permanent-build', 'big-creative-project'];

describe('field guide catalog', () => {
  it.each(CORE_BANDS)('offers the full guide and the right projects for %s', (band) => {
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
      ...topic.lessons.flatMap((lesson) => {
        const base = [lesson.title, lesson.demo, lesson.because, lesson.practice];
        if (lesson.doIt !== undefined) {
          const step = lesson.doIt;
          if (step.kind === 'split') {
            return [...base, step.prompt, step.itemLabel, ...step.targets.map((target) => target.label)];
          }
          if (step.kind === 'place') {
            return [
              ...base,
              step.prompt,
              ...step.items.map((item) => item.label),
              ...step.targets.map((target) => target.label),
            ];
          }
          return [...base, step.prompt, ...step.items.map((item) => item.label)];
        }
        return [...base, lesson.question, ...lesson.choices.map(({ label }) => label)];
      }),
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
        if (lesson.because.allow.length) allow.because = [...lesson.because.allow];
        if (lesson.practice.allow.length) allow.practice = [...lesson.practice.allow];
        const base = {
          id: lesson.id,
          band: lesson.band,
          title: t(lesson.title),
          demoIcon: lesson.demoIcon,
          demo: t(lesson.demo),
          because: t(lesson.because),
          practice: t(lesson.practice),
          ...(lesson.paint !== undefined ? { paint: lesson.paint } : {}),
          ...(lesson.activityId !== undefined ? { activityId: lesson.activityId } : {}),
        };
        if (lesson.doIt !== undefined) {
          const step = lesson.doIt;
          const doIt =
            step.kind === 'split'
              ? {
                  kind: 'split',
                  prompt: t(step.prompt),
                  total: step.total,
                  itemIcon: step.itemIcon,
                  itemLabel: t(step.itemLabel),
                  targets: step.targets.map((target) => ({
                    id: target.id,
                    icon: target.icon,
                    label: t(target.label),
                    count: target.count,
                  })),
                }
              : step.kind === 'place'
                ? {
                    kind: 'place',
                    prompt: t(step.prompt),
                    items: step.items.map((item) => ({
                      id: item.id,
                      icon: item.icon,
                      label: t(item.label),
                      fits: [...item.fits],
                    })),
                    targets: step.targets.map((target) => ({
                      id: target.id,
                      icon: target.icon,
                      label: t(target.label),
                      capacity: target.capacity,
                    })),
                  }
                : {
                    kind: 'order',
                    prompt: t(step.prompt),
                    items: step.items.map((item) => ({
                      id: item.id,
                      icon: item.icon,
                      label: t(item.label),
                    })),
                  };
          return {
            ...base,
            doIt,
            ...(Object.keys(allow).length ? { allow } : {}),
          };
        }
        if (lesson.question.allow.length) allow.question = [...lesson.question.allow];
        const choiceAllows = Object.fromEntries(
          lesson.choices.flatMap(({ label }, index) => (label.allow.length ? [[String(index), [...label.allow]]] : [])),
        );
        if (Object.keys(choiceAllows).length) allow.choices = choiceAllows;
        return {
          ...base,
          question: t(lesson.question),
          choices: lesson.choices.map(({ icon: picture, label }) => [picture, t(label)]),
          answer: lesson.answer,
          ...(Object.keys(allow).length ? { allow } : {}),
        };
      }),
    }));
    expect(displayed).toEqual(topics);
  });

  it('keeps glyph IDs disjoint from bundled emoji IDs, uses only valid catalog icons, and avoids spoiler demo icons', () => {
    const overlapping = FIELD_GUIDE_GLYPHS.filter((glyph) => isEmojiId(glyph));
    expect(overlapping).toEqual([]);
    const invalid: string[] = [];
    const spoilers: string[] = [];
    const checkIcon = (where: string, icon: string) => {
      if (!isCatalogIconId(icon)) invalid.push(`${where}: ${icon}`);
    };
    for (const topic of modules) {
      checkIcon(topic.id, topic.icon);
      for (const lesson of topic.lessons) {
        checkIcon(`${topic.id}/${lesson.id}`, lesson.demoIcon);
        if (lesson.doIt !== undefined) {
          if (lesson.doIt.kind === 'split') {
            checkIcon(lesson.id, lesson.doIt.itemIcon);
            for (const target of lesson.doIt.targets) {
              checkIcon(`${lesson.id}/${target.id}`, target.icon);
            }
          } else {
            for (const item of lesson.doIt.items) {
              checkIcon(`${lesson.id}/${item.id}`, item.icon);
            }
            if (lesson.doIt.kind === 'place') {
              for (const target of lesson.doIt.targets) {
                checkIcon(`${lesson.id}/${target.id}`, target.icon);
              }
            }
          }
          continue;
        }
        const answer = lesson.choices[lesson.answer];
        if (lesson.demoIcon === answer?.icon) spoilers.push(`${topic.id}/${lesson.id}`);
        for (const choice of lesson.choices) {
          checkIcon(lesson.id, choice.icon);
        }
      }
    }
    expect(invalid).toEqual([]);
    expect(spoilers).toEqual([]);
  });

  it('uses every declared field guide glyph in at least one topic, demoIcon, choice, or doIt step', () => {
    const used = new Set<string>();
    for (const topic of modules) {
      used.add(topic.icon);
      for (const lesson of topic.lessons) {
        used.add(lesson.demoIcon);
        if (lesson.doIt !== undefined) {
          if (lesson.doIt.kind === 'split') {
            used.add(lesson.doIt.itemIcon);
            for (const target of lesson.doIt.targets) used.add(target.icon);
          } else {
            for (const item of lesson.doIt.items) used.add(item.icon);
            if (lesson.doIt.kind === 'place') {
              for (const target of lesson.doIt.targets) used.add(target.icon);
            }
          }
        } else {
          for (const choice of lesson.choices) used.add(choice.icon);
        }
      }
    }
    const unused = FIELD_GUIDE_GLYPHS.filter((glyph) => !used.has(glyph));
    expect(unused).toEqual([]);
  });

  it('gives every doIt place lesson a valid assignment and keeps split sums exact', () => {
    const doItLessons = modules.flatMap((topic) => topic.lessons.filter((lesson) => lesson.doIt !== undefined));
    expect(doItLessons.length).toBeGreaterThanOrEqual(14);
    const broken: string[] = [];
    for (const lesson of doItLessons) {
      const step = lesson.doIt;
      if (step.kind === 'split') {
        const sum = step.targets.reduce((total, target) => total + target.count, 0);
        if (sum !== step.total) broken.push(`${lesson.id}: sum ${sum} !== ${step.total}`);
      } else if (step.kind === 'place') {
        const cap = new Map(step.targets.map((target) => [target.id, target.capacity]));
        const assign = (index: number): boolean => {
          const item = step.items[index];
          if (!item) return true;
          for (const targetId of item.fits) {
            const left = cap.get(targetId) ?? 0;
            if (left <= 0) continue;
            cap.set(targetId, left - 1);
            if (assign(index + 1)) return true;
            cap.set(targetId, left);
          }
          return false;
        };
        if (!assign(0)) broken.push(`${lesson.id}: no valid placement`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('never makes the right answer the longest choice in the newly added choice lessons', () => {
    const ids = [
      'laptop-care-band-6-8',
      'emergency-help-band-3-5',
      'ask-before-buy-band-6-8',
      'ask-before-buy-band-9-12',
      'kind-message-band-6-8',
      'kind-message-band-9-12',
      'exact-steps-band-3-5',
    ];
    const longest: string[] = [];
    for (const id of ids) {
      const lesson = modules.flatMap((topic) => topic.lessons).find((item) => item.id === id);
      if (!lesson || lesson.doIt !== undefined) {
        longest.push(`${id}: missing choice lesson`);
        continue;
      }
      const answerLen = t(lesson.choices[lesson.answer]?.label ?? lesson.title).length;
      const maxLen = Math.max(...lesson.choices.map((choice) => t(choice.label).length));
      if (answerLen >= maxLen) longest.push(`${id}: ${answerLen} >= ${maxLen}`);
    }
    expect(longest).toEqual([]);
  });

  it('never names only the answer choice in the lesson demonstration', () => {
    const stop = new Set([
      'a',
      'an',
      'the',
      'is',
      'are',
      'in',
      'on',
      'at',
      'of',
      'to',
      'for',
      'by',
      'with',
      'it',
      'my',
      'your',
      'and',
      'or',
      'from',
      'that',
      'this',
      'be',
      'can',
      'do',
      'we',
      'i',
      'you',
      'not',
      'no',
      'one',
      'two',
      'three',
      'four',
      'five',
      'six',
      'seven',
      'eight',
      'nine',
      'ten',
      'both',
      'all',
      'them',
      'they',
      'his',
      'her',
      'its',
    ]);
    const tokens = (value: string) =>
      value
        .toLowerCase()
        .split(/[\s.,?!;:"'()/-]+/)
        .map((word) => word.replace(/[^a-z0-9]/g, ''))
        .filter((word) => word.length >= 3 && !stop.has(word));
    const namesChoice = (demoWords: Set<string>, label: string) =>
      tokens(label).some(
        (word) =>
          demoWords.has(word) ||
          (word.length >= 4 && [...demoWords].some((other) => other.startsWith(word) || word.startsWith(other))),
      );
    // Safety lessons intentionally state their exact rule wording verbatim in the demonstration.
    const allowed = new Set([
      'life-skills/fire-safety-band-6-8',
      'life-skills/stranger-awareness-band-6-8',
      'life-skills/emergency-numbers-band-9-12',
      'life-skills/water-safety-band-3-5',
      'life-skills/emergency-help-band-3-5',
      'life-skills/someone-hurt-band-3-5',
    ]);
    const giveaways: string[] = [];
    for (const topic of modules) {
      for (const lesson of topic.lessons) {
        if (lesson.doIt !== undefined) continue;
        const key = `${topic.id}/${lesson.id}`;
        if (allowed.has(key)) continue;
        const demoWords = new Set(tokens(t(lesson.demo)));
        const hits = lesson.choices.map((choice) => namesChoice(demoWords, t(choice.label)));
        if (hits[lesson.answer] && !hits.some((hit, index) => index !== lesson.answer && hit)) {
          giveaways.push(key);
        }
      }
    }
    expect(giveaways).toEqual([]);
  });

  it('splits fire and injury help fast lessons with consistent order and no 911 for ages 3 to 5', () => {
    const lifeSkills = modules.find((topic) => topic.id === 'life-skills');
    const fire = lifeSkills?.lessons.find((lesson) => lesson.id === 'emergency-help-band-3-5');
    const hurt = lifeSkills?.lessons.find((lesson) => lesson.id === 'someone-hurt-band-3-5');
    expect(fire).toBeDefined();
    expect(hurt).toBeDefined();
    if (!fire || fire.doIt !== undefined || !hurt || hurt.doIt !== undefined) {
      throw new Error('Expected both emergency-help-band-3-5 and someone-hurt-band-3-5 to be choice lessons');
    }

    const fireDemo = t(fire.demo).toLowerCase();
    const fireBecause = t(fire.because).toLowerCase();
    const fireQuestion = t(fire.question).toLowerCase();
    // Fire must never say to tell a grown-up before getting out and staying out.
    expect(fireDemo.indexOf('get out')).toBeGreaterThanOrEqual(0);
    expect(fireDemo.indexOf('stay out')).toBeGreaterThan(fireDemo.indexOf('get out'));
    expect(fireDemo.indexOf('grown-up')).toBeGreaterThan(fireDemo.indexOf('stay out'));
    expect(fireBecause.indexOf('get out')).toBeGreaterThanOrEqual(0);
    expect(fireBecause.indexOf('stay out')).toBeGreaterThan(fireBecause.indexOf('get out'));
    expect(fireBecause.indexOf('grown-up')).toBeGreaterThan(fireBecause.indexOf('stay out'));
    expect(fireDemo).not.toContain('hurt');
    expect(fireQuestion).toContain('first');
    expect(t(fire.choices[fire.answer]?.label ?? fire.title).toLowerCase()).toContain('get out');
    expect(fireDemo).not.toMatch(/911|nine one one/);
    expect(fireBecause).not.toMatch(/911|nine one one/);
    expect(t(fire.practice)).not.toMatch(/911|nine one one/);

    const hurtDemo = t(hurt.demo).toLowerCase();
    const hurtBecause = t(hurt.because).toLowerCase();
    expect(hurtDemo).toContain('grown-up');
    expect(hurtDemo).toContain('emergency number');
    expect(hurtBecause).toContain('grown-up');
    expect(hurtBecause).toContain('emergency number');
    expect(hurtDemo).not.toContain('fire');
    expect(hurtDemo).not.toMatch(/911|nine one one/);
    expect(hurtBecause).not.toMatch(/911|nine one one/);
    expect(t(hurt.practice)).not.toMatch(/911|nine one one/);
    expect(t(hurt.practice)).toContain('Only call for real in an emergency.');
  });

  it('uses a bowl of dog food instead of a bone for a hungry dog, and a dog leash instead of a ribbon', () => {
    const careers = modules.find((topic) => topic.id === 'careers');
    const helper = careers?.lessons.find((lesson) => lesson.id === 'animal-helper-band-3-5');
    expect(helper).toBeDefined();
    if (!helper || helper.doIt !== undefined) throw new Error('Missing animal-helper-band-3-5');
    const answerChoice = helper.choices[helper.answer];
    expect(answerChoice?.icon).not.toBe('bone');
    expect(answerChoice?.icon).toBe('dog-food-bowl');
    const leashChoice = helper.choices.find((choice) => t(choice.label) === 'A leash');
    expect(leashChoice?.icon).toBe('dog-leash');
  });

  it('gives Find the beat and A home for crayons one defensible answer each', () => {
    const music = modules.find((topic) => topic.id === 'music');
    const beat = music?.lessons.find((lesson) => lesson.id === 'beat-band-3-5');
    if (!beat || beat.doIt !== undefined) throw new Error('Missing beat-band-3-5');
    expect(t(beat.question).toLowerCase()).toContain('drumsticks');
    expect(beat.choices[beat.answer]?.icon).toBe('drum');

    const capstoneTopic = modules.find((topic) => topic.id === 'capstones');
    const crayons = capstoneTopic?.lessons.find((lesson) => lesson.id === 'permanent-build-band-3-5');
    if (!crayons || crayons.doIt !== undefined) throw new Error('Missing permanent-build-band-3-5');
    expect(crayons.choices.map((choice) => choice.icon)).not.toContain('basket');
    expect(crayons.choices[crayons.answer]?.icon).toBe('box');
  });
});

describe('authoring errors', () => {
  const example = {
    id: 'anatomy',
    title: 'Example',
    icon: 'map',
    lessons: CORE_BANDS.map((band) => ({
      id: `lesson-${band}`,
      band,
      title: 'Animals',
      demoIcon: 'book',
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
    ['missing demo icon', { demoIcon: undefined }, ['demoIcon'], 'invalid_type'],
    ['raw unicode demo icon', { demoIcon: '🗺️' }, ['demoIcon'], 'custom'],
    ['unknown demo icon', { demoIcon: 'not-a-bundled-icon' }, ['demoIcon'], 'custom'],
    ['missing because', { because: undefined }, ['because'], 'invalid_type'],
    ['missing practice', { practice: undefined }, ['practice'], 'invalid_type'],
    ['unknown paint guide', { paint: 'rainbow' }, ['paint'], 'invalid_value'],
    ['invalid activity link ID', { activityId: 'Bad ID' }, ['activityId'], 'custom'],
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
    [
      'doIt mixed with choices',
      {
        doIt: {
          kind: 'order',
          prompt: 'Put them in order.',
          items: [
            { id: 'one', icon: 'apple', label: 'One' },
            { id: 'two', icon: 'pear', label: 'Two' },
          ],
        },
      },
      ['doIt'],
      'custom',
    ],
    [
      'missing both doIt and choices',
      { question: undefined, choices: undefined, answer: undefined },
      ['question'],
      'invalid_type',
    ],
  ] as const)('rejects %s', (_case, change, path, code) => {
    const lessons = [{ ...example.lessons[0], ...change }, ...example.lessons.slice(1)];
    const result = catalogSchema.safeParse([{ ...example, lessons }]);
    expect(result.error?.issues ?? []).toContainEqual(
      expect.objectContaining({ path: [0, 'lessons', 0, ...path], code }),
    );
  });

  it.each([
    [
      'unknown place target',
      {
        kind: 'place',
        prompt: 'Place items.',
        items: [
          { id: 'a', icon: 'apple', label: 'A', fits: ['missing'] },
          { id: 'b', icon: 'pear', label: 'B', fits: ['bin'] },
        ],
        targets: [
          { id: 'bin', icon: 'basket', label: 'Bin', capacity: 1 },
          { id: 'box', icon: 'box', label: 'Box', capacity: 1 },
        ],
      },
      ['doIt', 'items', 0, 'fits'],
    ],
    [
      'place targets without enough capacity',
      {
        kind: 'place',
        prompt: 'Place items.',
        items: [
          { id: 'a', icon: 'apple', label: 'A', fits: ['bin'] },
          { id: 'b', icon: 'pear', label: 'B', fits: ['bin'] },
          { id: 'c', icon: 'banana', label: 'C', fits: ['box'] },
        ],
        targets: [
          { id: 'bin', icon: 'basket', label: 'Bin', capacity: 1 },
          { id: 'box', icon: 'box', label: 'Box', capacity: 1 },
        ],
      },
      ['doIt', 'targets'],
    ],
    [
      'order duplicate labels',
      {
        kind: 'order',
        prompt: 'Order steps.',
        items: [
          { id: 'a', icon: 'apple', label: 'Step' },
          { id: 'b', icon: 'pear', label: 'step' },
        ],
      },
      ['doIt', 'items'],
    ],
    [
      'split counts that do not equal total',
      {
        kind: 'split',
        prompt: 'Split dollars.',
        total: 5,
        itemIcon: 'dollar-bill',
        itemLabel: 'One dollar',
        targets: [
          { id: 'save', icon: 'icon-wallet', label: 'Save', count: 2 },
          { id: 'spend', icon: 'icon-shopping-bag', label: 'Spend', count: 2 },
        ],
      },
      ['doIt', 'targets'],
    ],
  ] as const)('rejects invalid doIt: %s', (_case, doIt, path) => {
    const first = example.lessons[0];
    if (!first) throw new Error('Missing fixture');
    const base = {
      id: first.id,
      band: first.band,
      title: first.title,
      demoIcon: first.demoIcon,
      demo: first.demo,
      because: first.because,
      practice: first.practice,
      doIt,
    };
    const result = catalogSchema.safeParse([{ ...example, lessons: [base, ...example.lessons.slice(1)] }]);
    expect(result.error?.issues ?? []).toContainEqual(
      expect.objectContaining({ path: [0, 'lessons', 0, ...path], code: 'custom' }),
    );
  });
});
