import { describe, expect, it } from 'vitest';
import { COMPARE_SCENARIOS, generateLevel, SCENARIOS } from './level.ts';
import {
  classify,
  diagnose,
  evaluate,
  featureDistance,
  ITEMS,
  suggestHelpfulExample,
  type TrainingExample,
} from './model.ts';

const equalDistance = () => 0.5;

describe('teach-the-sorter nearest-match model', () => {
  it('is deterministic and gives distance 0 to an item itself', () => {
    expect(featureDistance(ITEMS.apple.features, ITEMS.apple.features)).toBe(0);
    const examples: TrainingExample[] = [
      { id: 'apple', label: 'fruit' },
      { id: 'boot', label: 'not-fruit' },
    ];
    expect(classify(examples, 'banana')).toEqual(classify(examples, 'banana'));
  });

  it('breaks equal-distance ties deterministically by item id in both input orders', () => {
    const appleFirst: TrainingExample[] = [
      { id: 'apple', label: 'fruit' },
      { id: 'balloon', label: 'not-fruit' },
    ];
    const balloonFirst: TrainingExample[] = [
      { id: 'balloon', label: 'not-fruit' },
      { id: 'apple', label: 'fruit' },
    ];
    const fromAppleFirst = classify(appleFirst, 'banana', equalDistance);
    const fromBalloonFirst = classify(balloonFirst, 'banana', equalDistance);
    expect(fromAppleFirst.distance).toBe(fromBalloonFirst.distance);
    expect(fromAppleFirst.nearestId).toBe('apple');
    expect(fromBalloonFirst.nearestId).toBe('apple');
  });

  it('throws when asked to classify with no examples', () => {
    expect(() => classify([], 'banana')).toThrow('at least one training example');
  });

  it('misses unseen colors from single-color fruit training and flips to 4/4 after adding the extra fruit', () => {
    for (const scenario of SCENARIOS) {
      const starterExamples: TrainingExample[] = scenario.starter.map((id) => ({ id, label: ITEMS[id].label }));
      const before = evaluate(starterExamples, scenario.tests);
      const beforeMisses = before.filter((p) => !p.correct);
      expect(beforeMisses.length, `${scenario.id} should genuinely miss before extra examples`).toBeGreaterThan(0);

      const withExtras: TrainingExample[] = [...scenario.starter, ...scenario.extras].map((id) => ({
        id,
        label: ITEMS[id].label,
      }));
      const after = evaluate(withExtras, scenario.tests);
      expect(
        after.every((p) => p.correct),
        `${scenario.id} should reach 4/4 after adding extras: ${JSON.stringify(after)}`,
      ).toBe(true);
      expect(diagnose(withExtras, after, [], scenario.tests)).toEqual({ kind: 'all-right' });
    }
  });

  it('only suggests tray examples that strictly improve actual predictions across all scenarios', () => {
    for (const scenario of SCENARIOS) {
      const starter = scenario.starter.map((id) => ({ id, label: ITEMS[id].label }));
      const basePreds = evaluate(starter, scenario.tests);
      const baseRight = basePreds.filter((p) => p.correct).length;
      const result = diagnose(starter, basePreds, scenario.extras, scenario.tests);
      expect(result.kind).toBe('try-adding');
      if (result.kind !== 'try-adding') continue;
      expect(scenario.extras).toContain(result.itemId);
      const nextRight = evaluate(
        [...starter, { id: result.itemId, label: ITEMS[result.itemId].label }],
        scenario.tests,
      ).filter((p) => p.correct).length;
      expect(nextRight).toBeGreaterThan(baseRight);
    }

    // Orange-fruit seed 3: tray is [pineapple, lemon, chair]. Pineapple fixes all 4 (+2), lemon only +1.
    const orangeScenario = SCENARIOS.find((s) => s.id === 'orange-fruit');
    expect(orangeScenario).toBeDefined();
    if (orangeScenario === undefined) return;
    const orangeStarter = orangeScenario.starter.map((id) => ({ id, label: ITEMS[id].label }));
    expect(suggestHelpfulExample(orangeStarter, orangeScenario.tests, orangeScenario.extras)?.id).toBe('pineapple');

    // Empty tray falls back cleanly without asking for an unavailable item.
    expect(diagnose(orangeStarter, evaluate(orangeStarter, orangeScenario.tests), [], orangeScenario.tests)).toEqual({
      kind: 'need-more-examples',
    });
  });

  it('flags mislabeled examples even when predictions match by luck', () => {
    const yellowScenario = SCENARIOS.find((s) => s.id === 'yellow-fruit');
    expect(yellowScenario).toBeDefined();
    if (yellowScenario === undefined) return;
    const reversed: TrainingExample[] = yellowScenario.starter.map((id) => ({
      id,
      label: id === 'boot' ? 'fruit' : 'not-fruit',
    }));
    const preds = evaluate(reversed, yellowScenario.tests);
    expect(preds.every((p) => p.correct)).toBe(true);
    const result = diagnose(reversed, preds, yellowScenario.extras, yellowScenario.tests);
    expect(result.kind).toBe('check-labels');
    if (result.kind !== 'check-labels') throw new Error('Expected check-labels diagnosis');
    expect(result.luckyMatch).toBe(true);
    expect(result.mislabeledIds).toContain('boot');
    expect(result.mislabeledIds).toContain('apple');
  });

  it('keeps starter, test, and extra sets disjoint in every scenario', () => {
    for (const scenario of SCENARIOS) {
      const seen = new Set<string>();
      for (const id of [...scenario.starter, ...scenario.tests, ...scenario.extras]) {
        expect(seen.has(id), `${scenario.id} duplicates ${id}`).toBe(false);
        seen.add(id);
      }
      expect(scenario.starter).toHaveLength(6);
      expect(scenario.tests).toHaveLength(4);
      expect(scenario.extras.length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('teach-the-sorter generateLevel', () => {
  it('is pure and covers all bands and difficulties including compare levels', () => {
    for (const band of ['band-6-8', 'band-9-12'] as const) {
      const levels = band === 'band-6-8' ? [1, 2, 3, 4] : [2, 3, 4, 5, 6, 7, 8];
      for (const difficulty of levels) {
        const first = generateLevel(123, difficulty, band);
        expect(generateLevel(123, difficulty, band)).toEqual(first);
        expect(first.tests).toHaveLength(4);
        expect(first.mode).toBe(band === 'band-9-12' && difficulty >= 5 ? 'compare' : 'teach');
      }
    }
  });

  it('reaches all four teach scenarios across seeds at difficulty 4', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      seen.add(generateLevel(seed, 4, 'band-9-12').scenarioId);
    }
    expect(seen.size).toBe(SCENARIOS.length);
  });

  it('makes complete sets beat incomplete sets in every compare scenario with real nearest-match math', () => {
    for (const scenario of COMPARE_SCENARIOS) {
      const completeExamples = scenario.complete.map((id) => ({ id, label: ITEMS[id].label }));
      const incompleteExamples = scenario.incomplete.map((id) => ({ id, label: ITEMS[id].label }));
      const completePreds = evaluate(completeExamples, scenario.tests);
      const incompletePreds = evaluate(incompleteExamples, scenario.tests);
      expect(
        completePreds.every((p) => p.correct),
        `${scenario.id} complete set should get 4/4: ${JSON.stringify(completePreds)}`,
      ).toBe(true);
      expect(
        incompletePreds.some((p) => !p.correct),
        `${scenario.id} incomplete set should miss at least one: ${JSON.stringify(incompletePreds)}`,
      ).toBe(true);
      expect(new Set([scenario.answer, ...scenario.distractors]).size).toBe(3);
      // The answer names a kind only the better sorter saw. No other choice does.
      const leftOut = (choice: string) => {
        const isKind = (id: keyof typeof ITEMS) => {
          const kind = ITEMS[id].label === 'fruit' ? 'fruits' : 'non-fruits';
          return choice === kind || choice === `${ITEMS[id].color}-${kind}`;
        };
        return scenario.complete.some(isKind) && !scenario.incomplete.some(isKind);
      };
      expect([scenario.answer, ...scenario.distractors].filter(leftOut), scenario.id).toEqual([scenario.answer]);
      for (const id of scenario.tests) {
        expect(scenario.complete, `${scenario.id} leaks test ${id}`).not.toContain(id);
        expect(scenario.incomplete, `${scenario.id} leaks test ${id}`).not.toContain(id);
      }
    }

    const sides = new Set<string>();
    const ids = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const level = generateLevel(seed, 7, 'band-9-12');
      if (level.mode === 'compare') {
        sides.add(level.incompleteSorter);
        ids.add(level.scenarioId);
      }
    }
    expect(sides).toEqual(new Set(['A', 'B']));
    expect(ids.size).toBe(COMPARE_SCENARIOS.length);
  });
});
