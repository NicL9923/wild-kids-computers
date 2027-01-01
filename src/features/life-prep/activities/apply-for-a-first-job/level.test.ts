import { describe, expect, it, vi } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel, type FirstJobLevel, type InterviewScenarioId } from './level.ts';
import { strings } from './strings.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

function hasStringEntry(key: string): boolean {
  return Object.hasOwn(strings, key);
}

describe('apply-for-a-first-job level generator', () => {
  it('generates valid, distinct build lines, removable lines, and scenario-matched interview choices across levels 1 to 5', async () => {
    vi.resetModules();
    const { generateLevel: freshGenerateLevel, isBuildBadKey } = await import('./level.ts');
    const seenBuildGood = new Set<string>();
    const seenBuildBad = new Set<string>();
    const seenRemoveDrop = new Set<string>();
    const seenRemoveKeep = new Set<string>();
    const seenScenarios = new Set<InterviewScenarioId>();

    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 60; seed += 1) {
        const level = freshGenerateLevel(seed, difficulty, CONTENT, LOOK);

        // Build step: 3 distinct strong lines + 2 distinct weak lines, every key backed by a real résumé line.
        expect(level.buildGood, `L${String(difficulty)} seed ${String(seed)} buildGood count`).toHaveLength(3);
        expect(level.buildBad, `L${String(difficulty)} seed ${String(seed)} buildBad count`).toHaveLength(2);
        expect(level.buildCandidates, `L${String(difficulty)} seed ${String(seed)} buildCandidates count`).toHaveLength(
          5,
        );
        expect(new Set(level.buildCandidates).size).toBe(5);
        expect(new Set(level.buildCandidates)).toEqual(new Set([...level.buildGood, ...level.buildBad]));
        for (const key of level.buildGood) {
          expect(isBuildBadKey(key), `${key} must be classified as strong`).toBe(false);
          expect(key.startsWith('build-good-'), `${key} must be a strong build line`).toBe(true);
          expect(hasStringEntry(key), `${key} must exist in strings`).toBe(true);
          seenBuildGood.add(key);
        }
        for (const key of level.buildBad) {
          expect(isBuildBadKey(key), `${key} must be classified as weak`).toBe(true);
          expect(hasStringEntry(key), `${key} must exist in strings`).toBe(true);
          expect(hasStringEntry(`why-${key}`), `why-${key} feedback must exist`).toBe(true);
          seenBuildBad.add(key);
        }

        // Remove step: 3 keep lines + 1 removable mistake line, all backed by real résumé lines.
        expect(level.removeLines, `L${String(difficulty)} seed ${String(seed)} removeLines count`).toHaveLength(4);
        expect(new Set(level.removeLines).size).toBe(4);
        expect(level.removeAnswer.startsWith('rem-drop-'), `${level.removeAnswer} must be a removable line`).toBe(true);
        expect(hasStringEntry(level.removeAnswer), `${level.removeAnswer} must exist in strings`).toBe(true);
        expect(level.removeLines.filter((k) => k === level.removeAnswer)).toHaveLength(1);
        seenRemoveDrop.add(level.removeAnswer);

        const keepLines = level.removeLines.filter((k) => k !== level.removeAnswer);
        expect(keepLines).toHaveLength(3);
        for (const key of keepLines) {
          expect(key.startsWith('rem-keep-'), `${key} must be a keep line`).toBe(true);
          expect(hasStringEntry(key), `${key} must exist in strings`).toBe(true);
          expect(hasStringEntry(`why-${key}`), `why-${key} feedback must exist`).toBe(true);
          seenRemoveKeep.add(key);
        }

        // Interview step: 1 best answer + 1 reasonable-but-weaker + 1 trap, all belonging to the active scenario.
        seenScenarios.add(level.interviewScenario);
        const prefix = `int-${level.interviewScenario}-`;
        expect(level.interviewAnswer, `L${String(difficulty)} seed ${String(seed)} interview answer`).toBe(
          `${prefix}best`,
        );
        expect(level.interviewChoices).toHaveLength(3);
        expect(new Set(level.interviewChoices)).toEqual(new Set([`${prefix}best`, `${prefix}ok`, `${prefix}trap`]));
        for (const key of level.interviewChoices) {
          expect(hasStringEntry(key), `${key} must exist in strings`).toBe(true);
        }
      }
    }

    // All pool entries are reachable across seeds so learners see full variety.
    expect(seenBuildGood.size).toBe(5);
    expect(seenBuildBad.size).toBe(4);
    expect(seenRemoveDrop.size).toBe(3);
    expect(seenRemoveKeep.size).toBe(3);
    expect(seenScenarios).toEqual(new Set<InterviewScenarioId>(['shift', 'learn', 'team']));
  });

  it('progresses mode and resume step kind cleanly from level 1 to level 5', () => {
    const expected: readonly {
      readonly difficulty: number;
      readonly mode: FirstJobLevel['mode'];
      readonly resumeStepKind: FirstJobLevel['resumeStepKind'];
    }[] = [
      { difficulty: 1, mode: 'build-resume', resumeStepKind: 'build' },
      { difficulty: 2, mode: 'remove-resume', resumeStepKind: 'remove' },
      { difficulty: 3, mode: 'interview', resumeStepKind: 'remove' },
      { difficulty: 4, mode: 'two-step', resumeStepKind: 'build' },
      { difficulty: 5, mode: 'two-step', resumeStepKind: 'remove' },
    ];

    for (const row of expected) {
      const level = generateLevel(2, row.difficulty, CONTENT, LOOK);
      expect(level.difficulty).toBe(row.difficulty);
      expect(level.mode, `L${String(row.difficulty)} mode`).toBe(row.mode);
      expect(level.resumeStepKind, `L${String(row.difficulty)} resumeStepKind`).toBe(row.resumeStepKind);
    }
  });

  it('clamps difficulty, stays deterministic per seed, and varies across seeds', () => {
    expect(generateLevel(4, 0, CONTENT, LOOK)).toEqual(generateLevel(4, 1, CONTENT, LOOK));
    expect(generateLevel(4, 9, CONTENT, LOOK)).toEqual(generateLevel(4, 5, CONTENT, LOOK));
    expect(generateLevel(4, 3.4, CONTENT, LOOK).difficulty).toBe(3);
    expect(generateLevel(4, 3.6, CONTENT, LOOK).difficulty).toBe(4);

    expect(generateLevel(11, 4, CONTENT, LOOK)).toEqual(generateLevel(11, 4, CONTENT, LOOK));
    const distinctCombos = new Set(
      Array.from({ length: 30 }, (_, i) => {
        const level = generateLevel(i + 1, 5, CONTENT, LOOK);
        return `${level.person.id}:${level.employer.id}:${level.removeAnswer}:${level.interviewScenario}`;
      }),
    );
    expect(distinctCombos.size).toBeGreaterThan(15);
  });
});
