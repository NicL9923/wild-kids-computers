import { describe, expect, it } from 'vitest';
import { generateLevel, SCENARIOS } from './level.ts';
import { classify, diagnose, evaluate, featureDistance, ITEMS, type TrainingExample } from './model.ts';

describe('teach-the-sorter nearest-match model', () => {
  it('is deterministic and gives distance 0 to an item itself', () => {
    expect(featureDistance(ITEMS.apple.features, ITEMS.apple.features)).toBe(0);
    const examples: TrainingExample[] = [
      { id: 'apple', label: 'fruit' },
      { id: 'boot', label: 'not-fruit' },
    ];
    expect(classify(examples, 'banana')).toEqual(classify(examples, 'banana'));
  });

  it('breaks equal-distance ties deterministically by item id', () => {
    const a: TrainingExample[] = [
      { id: 'apple', label: 'fruit' },
      { id: 'balloon', label: 'not-fruit' },
    ];
    const b: TrainingExample[] = [
      { id: 'balloon', label: 'not-fruit' },
      { id: 'apple', label: 'fruit' },
    ];
    expect(classify(a, 'apple').nearestId).toBe(classify(b, 'apple').nearestId);
    expect(classify(a, 'apple').correct).toBe(true);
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
      expect(diagnose(withExtras, after)).toBe('all-right');
    }
  });

  it('diagnoses the real missing fruit color or a mislabeled example', () => {
    const yellowScenario = SCENARIOS.find((s) => s.id === 'yellow-fruit');
    expect(yellowScenario).toBeDefined();
    if (yellowScenario === undefined) return;
    const starter = yellowScenario.starter.map((id) => ({ id, label: ITEMS[id].label }));
    expect(diagnose(starter, evaluate(starter, yellowScenario.tests))).toBe('need-yellow-fruit');

    const greenScenario = SCENARIOS.find((s) => s.id === 'green-fruit');
    expect(greenScenario).toBeDefined();
    if (greenScenario === undefined) return;
    const greenStarter = greenScenario.starter.map((id) => ({ id, label: ITEMS[id].label }));
    expect(diagnose(greenStarter, evaluate(greenStarter, greenScenario.tests))).toBe('need-green-fruit');

    const orangeScenario = SCENARIOS.find((s) => s.id === 'orange-fruit');
    expect(orangeScenario).toBeDefined();
    if (orangeScenario === undefined) return;
    const orangeStarter = orangeScenario.starter.map((id) => ({ id, label: ITEMS[id].label }));
    expect(diagnose(orangeStarter, evaluate(orangeStarter, orangeScenario.tests))).toBe('need-orange-fruit');

    const mislabeled: TrainingExample[] = yellowScenario.starter.map((id) => ({
      id,
      label: id === 'apple' ? 'not-fruit' : ITEMS[id].label,
    }));
    expect(diagnose(mislabeled, evaluate(mislabeled, yellowScenario.tests))).toBe('check-labels');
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
  it('is pure and covers all bands and difficulties', () => {
    for (const band of ['band-6-8', 'band-9-12'] as const) {
      for (const difficulty of [1, 2, 3, 4, 5]) {
        const first = generateLevel(123, difficulty, band);
        expect(generateLevel(123, difficulty, band)).toEqual(first);
        expect(first.starter).toHaveLength(6);
        expect(first.tests).toHaveLength(4);
      }
    }
  });

  it('reaches all four scenarios across seeds at higher difficulty', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      seen.add(generateLevel(seed, 4, 'band-9-12').scenarioId);
    }
    expect(seen.size).toBe(SCENARIOS.length);
  });
});
