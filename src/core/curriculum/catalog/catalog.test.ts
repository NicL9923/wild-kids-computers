import { describe, expect, it } from 'vitest';
import { CORE_BANDS, type VisualBand } from '../../bands.ts';
import { t, type SpokenHandle } from '../../strings/defineStrings.ts';
import { TOPIC_IDS } from '../topicIds.ts';
import { FIELD_GUIDE_GLYPHS, isCatalogIconId, isEmojiId } from './icons.ts';
import {
  getCachedCatalog,
  loadCatalog,
  loadTopic,
  modules,
  resetCatalogCache,
  type Lesson,
  type LessonStep,
  type TopicSourceModule,
} from './index.ts';
import { catalogSchema, topicSchema } from './schema.ts';

const discoveredFiles = import.meta.glob<TopicSourceModule>('./topics/*/strings.ts', { eager: true });

const milestones: Record<VisualBand, string[]> = {
  'band-3-5': ['shape-hunt', 'taste-journal', 'bedtime-checklist'],
  'band-6-8': ['birdhouse', 'garden', 'sewn-pouch', 'cooking', 'neighborhood-map'],
  'band-9-12': ['allowance-budget', 'repair', 'coded-game', 'sewn-plush', 'family-tree', 'career-day'],
};

const capstones = ['tiny-business', 'family-event', 'garden-to-table', 'permanent-build', 'big-creative-project'];
const projectsByBand: Record<VisualBand, readonly string[]> = {
  'band-3-5': ['my-picture-story', 'make-it-move'],
  'band-6-8': ['field-book-of-my-place', 'robot-art-show'],
  'band-9-12': ['tiny-shop-that-works', 'explain-it'],
};

function stepHandles(step: LessonStep): readonly SpokenHandle[] {
  switch (step.kind) {
    case 'say':
      return [step.text];
    case 'show':
      return [step.text, ...step.visuals.map((visual) => visual.label)];
    case 'predict':
      return [step.prompt, ...step.choices.map((choice) => choice.label), step.reveal];
    case 'choose':
      return [
        step.prompt,
        step.because,
        ...step.choices.flatMap((choice) => (choice.whyWrong ? [choice.label, choice.whyWrong] : [choice.label])),
      ];
    case 'sort':
      return [
        step.prompt,
        step.because,
        ...step.groups.map((group) => group.label),
        ...step.items.flatMap((item) => (item.whyWrong ? [item.label, item.whyWrong] : [item.label])),
      ];
    case 'order':
      return [step.prompt, step.because, ...step.items.map((item) => item.label)];
    case 'place':
      return [
        step.prompt,
        step.because,
        ...step.items.flatMap((item) => (item.whyWrong ? [item.label, item.whyWrong] : [item.label])),
        ...step.targets.map((target) => target.label),
      ];
    case 'match':
      return [
        step.prompt,
        step.because,
        ...step.pairs.flatMap((pair) =>
          pair.whyWrong ? [pair.leftLabel, pair.rightLabel, pair.whyWrong] : [pair.leftLabel, pair.rightLabel],
        ),
      ];
    case 'try':
      return step.because ? [step.text, step.because] : [step.text];
  }
}

function stepIcons(step: LessonStep): readonly string[] {
  switch (step.kind) {
    case 'say':
      return [step.icon];
    case 'show':
      return step.visuals.map((visual) => visual.icon);
    case 'predict':
      return [...step.choices.map((choice) => choice.icon), step.revealIcon];
    case 'choose':
      return step.choices.map((choice) => choice.icon);
    case 'sort':
      return [...step.groups.map((group) => group.icon), ...step.items.map((item) => item.icon)];
    case 'order':
      return step.items.map((item) => item.icon);
    case 'place':
      return [...step.items.map((item) => item.icon), ...step.targets.map((target) => target.icon)];
    case 'match':
      return step.pairs.flatMap((pair) => [pair.leftIcon, pair.rightIcon]);
    case 'try':
      return step.icon ? [step.icon] : [];
  }
}

function lessonHandles(lesson: Lesson): readonly SpokenHandle[] {
  const projectHandles =
    lesson.project === undefined
      ? []
      : [lesson.project.improve, ...lesson.project.sittings.flatMap((sitting) => [sitting.title, sitting.prompt])];
  if (lesson.steps !== undefined) {
    return [lesson.title, lesson.because, ...lesson.steps.flatMap(stepHandles), ...projectHandles];
  }
  const base = [lesson.title, lesson.demo, lesson.because, lesson.practice, ...projectHandles];
  if (lesson.doIt !== undefined) {
    const step = lesson.doIt;
    if (step.kind === 'split') {
      return [...base, step.prompt, step.itemLabel, ...step.targets.map((target) => target.label)];
    }
    if (step.kind === 'place') {
      return [
        ...base,
        step.prompt,
        ...step.items.flatMap((item) => (item.whyWrong ? [item.label, item.whyWrong] : [item.label])),
        ...step.targets.map((target) => target.label),
      ];
    }
    return [...base, step.prompt, ...step.items.map((item) => item.label)];
  }
  return [
    ...base,
    lesson.question,
    ...lesson.choices.flatMap((choice) => (choice.whyWrong ? [choice.label, choice.whyWrong] : [choice.label])),
  ];
}

describe('field guide catalog', () => {
  it('discovers one file per topic by convention and lazy-loads the same catalog', async () => {
    const fileTopicIds = Object.values(discoveredFiles).map((mod) => mod.topic.id);
    expect(new Set(fileTopicIds)).toEqual(new Set(TOPIC_IDS));
    expect(modules.map((topic) => topic.id)).toEqual([...TOPIC_IDS]);

    resetCatalogCache();
    expect(getCachedCatalog()).toBeNull();
    const loaded = await loadCatalog();
    expect(getCachedCatalog()).toBe(loaded);
    expect(loaded.map((topic) => topic.id)).toEqual([...TOPIC_IDS]);
    expect(loaded.flatMap((topic) => topic.lessons.map((l) => l.id))).toEqual(
      modules.flatMap((topic) => topic.lessons.map((l) => l.id)),
    );

    const anatomy = await loadTopic('anatomy');
    expect(anatomy.id).toBe('anatomy');
    expect(anatomy.lessons.length).toBeGreaterThanOrEqual(4);
  });

  it.each(CORE_BANDS)('offers the full guide and the right projects for %s', (band) => {
    const available = modules.map(({ id, lessons }) => ({
      id,
      lessons: lessons.filter((lesson) => lesson.band === band).map((lesson) => lesson.id),
    }));
    expect(available.filter(({ lessons }) => lessons.length > 0).map(({ id }) => id)).toEqual([...TOPIC_IDS]);
    expect(available.find(({ id }) => id === 'milestones')?.lessons).toEqual(
      milestones[band].map((id) => `${id}-${band}`),
    );
    expect(available.find(({ id }) => id === 'capstones')?.lessons).toEqual([
      ...projectsByBand[band].map((id) => `${id}-${band}`),
      ...capstones.map((id) => `${id}-${band}`),
    ]);
    const capstoneTopic = modules.find(({ id }) => id === 'capstones');
    const bandProjects = capstoneTopic?.lessons.filter(
      (lesson) => lesson.band === band && lesson.project !== undefined,
    );
    expect(bandProjects?.map((lesson) => lesson.id)).toEqual(projectsByBand[band].map((id) => `${id}-${band}`));
    for (const projectLesson of bandProjects ?? []) {
      expect(projectLesson.project?.sittings.length).toBeGreaterThanOrEqual(2);
      expect(projectLesson.project?.sittings.length).toBeLessThanOrEqual(3);
      expect(t(projectLesson.project?.improve ?? projectLesson.title).length).toBeGreaterThan(10);
    }
  });

  it('registers every prompt and spoken choice in its topic catalog', () => {
    for (const source of Object.values(discoveredFiles)) {
      const built = modules.find((topic) => topic.id === source.topic.id);
      if (built === undefined) throw new Error(`Missing built topic ${source.topic.id}`);
      const handles = [built.title, ...built.lessons.flatMap(lessonHandles)];
      expect(new Set(handles), source.topic.id).toEqual(new Set(Object.values(source.strings)));
      expect(handles.filter((handle) => handle.kind !== 'spoken' || !handle.speech.trim())).toEqual([]);
    }
  });

  it('includes six converted stepped lessons (two per core band) covering all 9 step kinds', () => {
    const stepped = modules.flatMap((topic) => topic.lessons.filter((lesson) => lesson.steps !== undefined));
    expect(stepped.length).toBeGreaterThanOrEqual(6);
    for (const band of CORE_BANDS) {
      expect(stepped.filter((lesson) => lesson.band === band).length).toBeGreaterThanOrEqual(2);
    }
    const kinds = new Set(stepped.flatMap((lesson) => lesson.steps.map((step) => step.kind)));
    expect([...kinds].toSorted()).toEqual([
      'choose',
      'match',
      'order',
      'place',
      'predict',
      'say',
      'show',
      'sort',
      'try',
    ]);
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
        if (lesson.steps !== undefined) {
          for (const step of lesson.steps) {
            for (const icon of stepIcons(step)) checkIcon(`${lesson.id}/${step.kind}`, icon);
          }
          continue;
        }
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

  it('uses every declared field guide glyph in at least one topic, demoIcon, choice, doIt, or step', () => {
    const used = new Set<string>();
    for (const topic of modules) {
      used.add(topic.icon);
      for (const lesson of topic.lessons) {
        used.add(lesson.demoIcon);
        if (lesson.steps !== undefined) {
          for (const step of lesson.steps) {
            for (const icon of stepIcons(step)) used.add(icon);
          }
        } else if (lesson.doIt !== undefined) {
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

  it('gives every doIt and stepped place lesson a valid assignment and keeps split sums exact', () => {
    const doItLessons = modules.flatMap((topic) => topic.lessons.filter((lesson) => lesson.doIt !== undefined));
    expect(doItLessons.length).toBeGreaterThanOrEqual(14);
    const broken: string[] = [];

    const checkPlace = (
      id: string,
      items: readonly { readonly fits: readonly string[] }[],
      targets: readonly { readonly id: string; readonly capacity: number }[],
    ) => {
      const cap = new Map(targets.map((target) => [target.id, target.capacity]));
      const assign = (index: number): boolean => {
        const item = items[index];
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
      if (!assign(0)) broken.push(`${id}: no valid placement`);
    };

    for (const lesson of doItLessons) {
      const step = lesson.doIt;
      if (step.kind === 'split') {
        const sum = step.targets.reduce((total, target) => total + target.count, 0);
        if (sum !== step.total) broken.push(`${lesson.id}: sum ${sum} !== ${step.total}`);
      } else if (step.kind === 'place') {
        checkPlace(lesson.id, step.items, step.targets);
      }
    }
    for (const lesson of modules.flatMap((topic) => topic.lessons)) {
      if (lesson.steps === undefined) continue;
      for (const step of lesson.steps) {
        if (step.kind === 'place') checkPlace(lesson.id, step.items, step.targets);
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
      if (!lesson || lesson.doIt !== undefined || lesson.steps !== undefined) {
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
        if (lesson.doIt !== undefined || lesson.steps !== undefined) continue;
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
    if (
      !fire ||
      fire.doIt !== undefined ||
      fire.steps !== undefined ||
      !hurt ||
      hurt.doIt !== undefined ||
      hurt.steps !== undefined
    ) {
      throw new Error('Expected both emergency-help-band-3-5 and someone-hurt-band-3-5 to be choice lessons');
    }

    const fireDemo = t(fire.demo).toLowerCase();
    const fireBecause = t(fire.because).toLowerCase();
    const fireQuestion = t(fire.question).toLowerCase();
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
    if (!helper || helper.doIt !== undefined || helper.steps !== undefined) {
      throw new Error('Missing animal-helper-band-3-5');
    }
    const answerChoice = helper.choices[helper.answer];
    expect(answerChoice?.icon).not.toBe('bone');
    expect(answerChoice?.icon).toBe('dog-food-bowl');
    const leashChoice = helper.choices.find((choice) => t(choice.label) === 'A leash');
    expect(leashChoice?.icon).toBe('dog-leash');
  });

  it('gives Find the beat and A home for crayons one defensible answer each', () => {
    const music = modules.find((topic) => topic.id === 'music');
    const beat = music?.lessons.find((lesson) => lesson.id === 'beat-band-3-5');
    if (!beat || beat.doIt !== undefined || beat.steps !== undefined) throw new Error('Missing beat-band-3-5');
    expect(t(beat.question).toLowerCase()).toContain('steady beat');
    expect(beat.choices[beat.answer]?.icon).toBe('drum');
    expect(t(beat.choices[beat.answer]?.label ?? beat.title).toLowerCase()).toContain('tap');

    const capstoneTopic = modules.find((topic) => topic.id === 'capstones');
    const crayons = capstoneTopic?.lessons.find((lesson) => lesson.id === 'permanent-build-band-3-5');
    if (!crayons || crayons.doIt !== undefined || crayons.steps !== undefined) {
      throw new Error('Missing permanent-build-band-3-5');
    }
    expect(crayons.choices.map((choice) => choice.icon)).not.toContain('basket');
    expect(crayons.choices[crayons.answer]?.icon).toBe('box');
  });

  it('fixes fire safety, first aid, saving price, gravity task, and international wording', () => {
    const byId = new Map(modules.flatMap((topic) => topic.lessons.map((lesson) => [lesson.id, lesson])));
    const allTextOf = (id: string) => {
      const lesson = byId.get(id);
      if (!lesson) throw new Error(`Missing lesson ${id}`);
      return lessonHandles(lesson)
        .map((handle) => t(handle))
        .join(' ')
        .toLowerCase();
    };

    const fire68 = allTextOf('fire-safety-band-6-8');
    expect(fire68).toContain('beep');
    expect(fire68).toContain('crawl low');
    expect(fire68).toContain('stay outside');
    expect(fire68).toContain('shut the door');
    expect(fire68).toContain('emergency number');

    const call68 = allTextOf('emergency-call-band-6-8');
    expect(call68).not.toContain('in america');
    expect(call68).toContain('emergency number');

    const emergency912 = allTextOf('emergency-numbers-band-9-12');
    expect(emergency912).not.toContain('in america');
    expect(emergency912).toContain('united states and canada');
    expect(emergency912).toContain('trapped');

    const firstAid = allTextOf('first-aid-band-9-12');
    expect(firstAid).toContain('press');
    expect(firstAid).toContain('bleeding');
    expect(firstAid).toContain('rinse');
    expect(firstAid).toContain('pat');
    expect(firstAid).toContain('dry');
    expect(firstAid).toContain('bandage');
    expect(firstAid).toContain('grown-up');

    const saving = byId.get('saving-band-6-8');
    if (!saving || saving.doIt === undefined || saving.doIt.kind !== 'split') {
      throw new Error('Expected saving-band-6-8 split lesson');
    }
    expect(t(saving.demo).toLowerCase()).toContain('six dollars');
    expect(t(saving.demo).toLowerCase()).not.toContain('five dollars');
    expect(saving.doIt.total).toBe(6);

    const gravity = allTextOf('gravity-and-orbits-band-6-8');
    expect(gravity).not.toContain('which lands first');
    expect(gravity).toContain('orbit');

    const continents = allTextOf('continents-and-oceans-band-6-8');
    expect(continents).toContain('many maps show seven');

    const equator = allTextOf('equator-and-climate-band-9-12');
    expect(equator).toContain('most places');

    const galaxies = allTextOf('stars-and-galaxies-band-9-12');
    expect(galaxies).toContain('big galaxy');

    const taste = byId.get('taste-journal-band-3-5');
    if (!taste || taste.doIt !== undefined || taste.steps !== undefined) {
      throw new Error('Expected taste-journal-band-3-5 choice lesson');
    }
    expect(taste.choices.map((c) => c.icon)).not.toContain('onion');
  });

  it('gates body changes lessons with restrictedTo and parentOpens, uses no anatomical icons, and keeps body safety ungated for every band', () => {
    const health = modules.find((topic) => topic.id === 'health');
    const bodyChanges = (health?.lessons ?? []).filter((lesson) => lesson.parentOpens === true);
    expect(bodyChanges.length).toBeGreaterThanOrEqual(3);
    expect(bodyChanges.length).toBeLessThanOrEqual(4);
    const bannedBodyIcons = new Set([
      'organ-brain',
      'organ-lungs',
      'organ-ribs',
      'organ-skull',
      'bone',
      'ear',
      'eye',
      'nose',
      'mouth',
      'tongue',
      'tooth',
      'foot',
      'leg',
      'hand',
      'arm',
    ]);
    const usedBanned: string[] = [];
    for (const lesson of bodyChanges) {
      expect(lesson.band).toBe('band-9-12');
      expect(lesson.restrictedTo).toBe('band-9-12');
      expect(lesson.parentOpens).toBe(true);
      if (bannedBodyIcons.has(lesson.demoIcon)) usedBanned.push(`${lesson.id}: ${lesson.demoIcon}`);
      for (const step of lesson.steps ?? []) {
        for (const iconId of stepIcons(step)) {
          if (bannedBodyIcons.has(iconId)) usedBanned.push(`${lesson.id}: ${iconId}`);
        }
      }
    }
    expect(usedBanned).toEqual([]);

    const lifeSkills = modules.find((topic) => topic.id === 'life-skills');
    const openSafetyIds = [
      'body-safety-band-3-5',
      'say-no-leave-tell-band-6-8',
      'boundaries-and-help-band-9-12',
      'emergency-numbers-band-9-12',
    ];
    for (const id of openSafetyIds) {
      const lesson = lifeSkills?.lessons.find((item) => item.id === id);
      expect(lesson, id).toBeDefined();
      expect(lesson?.restrictedTo).toBeUndefined();
      expect(lesson?.parentOpens).toBeUndefined();
    }
  });

  it('keeps every lesson that names genitals or explains reproduction off until a parent opens it', () => {
    const sensitive =
      /\b(penis|testicles?|scrotum|foreskin|vulva|vagina|vaginal|labia|clitoris|anus|uterus|cervix|endometrium|fallopian|ovar(y|ies)|ovulation|sperm|semen|seminal|prostate|epididymis|vas deferens|erections?|placenta|umbilical|amniotic|pregnan(t|cy))\b/i;
    const gated = modules.flatMap((topic) => topic.lessons).filter((lesson) => lesson.parentOpens === true);
    const open = modules.flatMap((topic) => topic.lessons).filter((lesson) => lesson.parentOpens !== true);
    const wordsOf = (lesson: (typeof open)[number]) => JSON.stringify(lesson);

    expect(open.filter((lesson) => sensitive.test(wordsOf(lesson))).map((lesson) => lesson.id)).toEqual([]);
    // The pattern does find the lessons it is meant to guard.
    expect(gated.filter((lesson) => sensitive.test(wordsOf(lesson))).length).toBeGreaterThanOrEqual(12);
    // Growing ahead never lowers the age: each opens no earlier than the band it was written for.
    expect(gated.filter((lesson) => lesson.restrictedTo !== lesson.band).map((lesson) => lesson.id)).toEqual([]);
  });

  it('provides 2 to 4 teen (band-13-17) stepped lessons in money, careers, home-economics, practical-life, and health', () => {
    const teenTopics = ['money', 'careers', 'home-economics', 'practical-life', 'health'] as const;
    for (const topicId of teenTopics) {
      const topic = modules.find((item) => item.id === topicId);
      const teenLessons = (topic?.lessons ?? []).filter((lesson) => lesson.band === 'band-13-17');
      expect(teenLessons.length, topicId).toBeGreaterThanOrEqual(2);
      expect(teenLessons.length, topicId).toBeLessThanOrEqual(4);
      for (const lesson of teenLessons) {
        expect(lesson.steps, lesson.id).toBeDefined();
      }
    }
  });
});

describe('body safety wording', () => {
  const lifeSkills = modules.find((topic) => topic.id === 'life-skills');

  it.each([
    'body-safety-band-3-5',
    'private-parts-band-3-5',
    'doctor-checkup-band-3-5',
    'say-no-leave-tell-band-6-8',
    'private-parts-and-privacy-band-6-8',
    'doctor-checkup-band-6-8',
    'boundaries-and-help-band-9-12',
    'body-privacy-band-9-12',
    'checkups-and-exams-band-9-12',
    'checkups-and-consent-band-13-17',
  ])('%s says it is never the child’s fault, and never makes saying no or leaving the right answer', (id) => {
    const lesson = lifeSkills?.lessons.find((item) => item.id === id);
    if (lesson === undefined) throw new Error(`No lesson ${id}.`);
    expect(t(lesson.because)).toMatch(/you can (always )?tell.*never your fault/i);
    const demands = (lesson.steps ?? []).flatMap((step) => {
      // An order step would mark telling first as a miss.
      if (step.kind === 'order') return ['order step'];
      const lines = 'because' in step && step.because !== undefined ? [t(step.because)] : [];
      const pushed = lines.filter((line) => /\bsay no, |right away/i.test(line));
      // Nor may the right choice be one a frightened child could not make.
      const right = step.kind === 'choose' ? step.choices[step.answer] : undefined;
      if (right !== undefined && /^(leave|say no|run|get away)\b/i.test(t(right.label))) pushed.push(t(right.label));
      return pushed;
    });
    expect(demands).toEqual([]);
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
    ['restrictedTo older than lesson band', { restrictedTo: 'band-9-12' }, ['restrictedTo'], 'custom'],
    ['blank demo', { demo: ' ' }, ['demo'], 'too_small'],
    ['missing demo icon', { demoIcon: undefined }, ['demoIcon'], 'invalid_type'],
    ['raw unicode demo icon', { demoIcon: '🗺️' }, ['demoIcon'], 'custom'],
    ['unknown demo icon', { demoIcon: 'not-a-bundled-icon' }, ['demoIcon'], 'custom'],
    ['missing because', { because: undefined }, ['because'], 'invalid_type'],
    ['missing practice', { practice: undefined }, ['practice'], 'invalid_type'],
    ['unknown paint guide', { paint: 'rainbow' }, ['paint'], 'invalid_value'],
    ['invalid activity link ID', { activityId: 'Bad ID' }, ['activityId'], 'custom'],
    ['whyWrong on the right answer', { whyWrong: { '1': 'Ducks do quack.' } }, ['whyWrong', '1'], 'custom'],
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

  it('validates stepped lessons per band and rejects missing why or apply questions at 9-12', () => {
    const base912 = {
      id: 'sample-band-9-12',
      band: 'band-9-12' as const,
      title: 'Sample',
      demoIcon: 'book',
      because: 'Because.',
      steps: [
        { kind: 'say', icon: 'book', text: 'Intro.' },
        {
          kind: 'choose',
          prompt: 'Pick one.',
          choices: [
            { icon: 'dog', label: 'Dog' },
            { icon: 'cat', label: 'Cat' },
            { icon: 'duck', label: 'Duck' },
          ],
          answer: 0,
          because: 'Dog.',
        },
        { kind: 'say', icon: 'dog', text: 'More info.' },
        { kind: 'try', text: 'Try it.' },
      ],
    };
    const bad = topicSchema.safeParse({
      ...example,
      lessons: [...example.lessons.slice(0, 2), base912],
    });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues.map((i) => i.message)).toEqual(
      expect.arrayContaining([expect.stringContaining('role "why"'), expect.stringContaining('situation: "apply"')]),
    );

    // Rejects too many steps for band-3-5 (allows 2 to 3).
    const tooMany35 = topicSchema.safeParse({
      ...example,
      lessons: [
        {
          id: 'many-band-3-5',
          band: 'band-3-5',
          title: 'Too many',
          demoIcon: 'sun',
          because: 'Sun.',
          steps: [
            { kind: 'say', icon: 'sun', text: 'One.' },
            { kind: 'say', icon: 'moon', text: 'Two.' },
            {
              kind: 'choose',
              prompt: 'Pick.',
              choices: [
                { icon: 'sun', label: 'Sun' },
                { icon: 'moon', label: 'Moon' },
                { icon: 'cloud', label: 'Cloud' },
              ],
              answer: 0,
              because: 'Sun.',
            },
            { kind: 'try', text: 'Try.' },
          ],
        },
        ...example.lessons.slice(1),
      ],
    });
    expect(tooMany35.success).toBe(false);

    // Validates project format (2 to 3 sittings, valid tool, unique sitting IDs).
    const validProject = topicSchema.safeParse({
      ...example,
      lessons: [
        {
          ...example.lessons[0],
          project: {
            tool: 'book',
            sittings: [
              { id: 'plan', title: 'Plan it', prompt: 'Pick three pictures.' },
              { id: 'make', title: 'Build it', prompt: 'Put them in a book.' },
            ],
            improve: 'Read your book aloud and change one page.',
          },
        },
        ...example.lessons.slice(1),
      ],
    });
    expect(validProject.success).toBe(true);

    const badProject = topicSchema.safeParse({
      ...example,
      lessons: [
        {
          ...example.lessons[0],
          project: {
            tool: 'book',
            sittings: [{ id: 'only-one', title: 'One', prompt: 'Only one sitting.' }],
            improve: 'Improve it.',
          },
        },
        ...example.lessons.slice(1),
      ],
    });
    expect(badProject.success).toBe(false);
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
