import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

const COVERED_SCENARIO = {
  renters: 'claim-renters-theft',
  auto: 'claim-auto-crash',
  health: 'claim-health-er',
} as const;

const EXCLUDED_SCENARIO = {
  renters: 'claim-renters-flood',
  auto: 'claim-auto-wear',
  health: 'claim-health-cosmetic',
} as const;

const POLICY_LIMIT = {
  renters: 1_500_000,
  auto: 2_500_000,
  health: 5_000_000,
} as const;

const BASE_DEDUCTIBLE = {
  renters: 50_000,
  auto: 75_000,
  health: 100_000,
} as const;

const PREMIUM_POOL = {
  renters: [1_800, 2_200, 2_600],
  auto: [11_500, 13_500, 15_000],
  health: [18_000, 22_000, 25_000],
} as const;

const L4_DEDUCTIBLE_POOL = {
  renters: [25_000, 50_000],
  auto: [50_000, 75_000, 100_000],
  health: [50_000, 100_000, 150_000],
} as const;

const L5_SPEC_POOLS = {
  renters: {
    planAPremiums: [2_200, 2_500, 2_800],
    planADeductibles: [25_000, 30_000],
    premiumDiffs: [300, 500, 800, 1_100],
    planBDeductibles: [60_000, 85_000, 100_000],
    claimLosses: [120_000, 150_000, 180_000, 210_000],
  },
  auto: {
    planAPremiums: [12_500, 13_500, 14_500, 15_500],
    planADeductibles: [25_000, 50_000],
    premiumDiffs: [2_000, 3_500, 5_000, 6_500],
    planBDeductibles: [75_000, 100_000, 125_000],
    claimLosses: [180_000, 220_000, 260_000, 310_000],
  },
  health: {
    planAPremiums: [21_000, 23_000, 25_000],
    planADeductibles: [50_000, 75_000],
    premiumDiffs: [3_000, 5_000, 7_500, 9_500],
    planBDeductibles: [125_000, 150_000, 200_000],
    claimLosses: [220_000, 260_000, 320_000, 380_000],
  },
} as const;

describe('what-insurance-does level generator', () => {
  it('returns the same level for the same seed and clamps difficulty to 1..5', () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
      expect(generateLevel(13, difficulty, CONTENT, LOOK)).toEqual(generateLevel(13, difficulty, CONTENT, LOOK));
    }
    expect(generateLevel(4, 0, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(4, -2, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(4, 1.4, CONTENT, LOOK).difficulty).toBe(1);
    expect(generateLevel(4, 1.6, CONTENT, LOOK).difficulty).toBe(2);
    expect(generateLevel(4, 6, CONTENT, LOOK).difficulty).toBe(5);
    expect(generateLevel(4, 20, CONTENT, LOOK).difficulty).toBe(5);
  });

  it('matches risks to three shuffled policy types with accurate policy declarations at level 1', () => {
    const policiesSeen = new Set<string>();
    const ordersSeen = new Set<string>();
    const premiumsByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };

    for (let seed = 1; seed <= 80; seed += 1) {
      const level = generateLevel(seed, 1, CONTENT, LOOK);
      expect(level.difficulty).toBe(1);
      expect(level.mode).toBe('match-type');
      expect(level.scenarioId).toBeNull();
      expect(level.lossCents).toBe(0);
      expect(level.covered).toBe(true);
      expect(level.amountAnswerCents).toBeNull();
      expect(level.amountChoices).toEqual([]);
      expect(level.annualCompare).toBeNull();
      expect(level.annualAnswer).toBeNull();
      expect(level.annualChoices).toEqual([]);

      expect(level.typeChoices).toHaveLength(3);
      expect([...level.typeChoices].toSorted()).toEqual(['auto', 'health', 'renters']);
      expect(level.typeChoices).toContain(level.policyType);

      expect(PREMIUM_POOL[level.policyType]).toContain(level.monthlyPremiumCents);
      expect(level.deductibleCents).toBe(BASE_DEDUCTIBLE[level.policyType]);
      expect(level.limitCents).toBe(POLICY_LIMIT[level.policyType]);

      policiesSeen.add(level.policyType);
      ordersSeen.add(level.typeChoices.join(','));
      premiumsByPolicy[level.policyType].add(level.monthlyPremiumCents);
    }

    expect(policiesSeen).toEqual(new Set(['renters', 'auto', 'health']));
    expect(ordersSeen.size).toBeGreaterThanOrEqual(4);
    expect(premiumsByPolicy.renters).toEqual(new Set([1_800, 2_200, 2_600]));
    expect(premiumsByPolicy.auto).toEqual(new Set([11_500, 13_500, 15_000]));
    expect(premiumsByPolicy.health).toEqual(new Set([18_000, 22_000, 25_000]));
  });

  it('computes exact deductible payouts and plausible distractors for levels 2, 3, and 4', () => {
    const l2AboveOffsets = new Set<number>();
    const l3Covered = new Set<boolean>();
    const l3Scenarios = new Set<string>();
    const l4Kinds = new Set<string>();
    const l4BelowOffsets = new Set<number>();
    const l4DeductiblesByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };

    for (let seed = 1; seed <= 120; seed += 1) {
      // Level 2: always covered above deductible.
      const l2 = generateLevel(seed, 2, CONTENT, LOOK);
      expect(l2.difficulty).toBe(2);
      expect(l2.mode).toBe('claim-payout');
      expect(l2.covered).toBe(true);
      expect(l2.typeChoices).toEqual([]);
      expect(l2.annualCompare).toBeNull();
      expect(l2.annualAnswer).toBeNull();
      expect(l2.annualChoices).toEqual([]);
      expect(l2.deductibleCents).toBe(BASE_DEDUCTIBLE[l2.policyType]);
      expect(l2.limitCents).toBe(POLICY_LIMIT[l2.policyType]);
      expect(l2.scenarioId).toBe(COVERED_SCENARIO[l2.policyType]);
      const l2Diff = l2.lossCents - l2.deductibleCents;
      expect([70_000, 110_000, 160_000, 210_000]).toContain(l2Diff);
      l2AboveOffsets.add(l2Diff);
      expect(l2.amountAnswerCents).toBe(l2Diff);
      expect(l2.amountChoices).toHaveLength(4);
      expect(new Set(l2.amountChoices).size).toBe(4);
      // Distractors reflect forgetting the deductible, picking the deductible, or answering $0.
      expect(l2.amountChoices).toContain(l2Diff);
      expect(l2.amountChoices).toContain(l2.lossCents);
      expect(l2.amountChoices).toContain(l2.deductibleCents);
      expect(l2.amountChoices).toContain(0);

      // Level 3: mixes excluded perils ($0) and covered claims above deductible (never below deductible).
      const l3 = generateLevel(seed, 3, CONTENT, LOOK);
      expect(l3.difficulty).toBe(3);
      expect(l3.mode).toBe('claim-payout');
      expect(l3.deductibleCents).toBe(BASE_DEDUCTIBLE[l3.policyType]);
      expect(l3.limitCents).toBe(POLICY_LIMIT[l3.policyType]);
      expect(l3.lossCents).toBeGreaterThan(l3.deductibleCents);
      expect(l3.scenarioId).toBe(l3.covered ? COVERED_SCENARIO[l3.policyType] : EXCLUDED_SCENARIO[l3.policyType]);
      const expectedL3 = l3.covered ? l3.lossCents - l3.deductibleCents : 0;
      expect(l3.amountAnswerCents).toBe(expectedL3);
      expect(l3.amountChoices).toHaveLength(4);
      expect(new Set(l3.amountChoices).size).toBe(4);
      expect(l3.amountChoices).toContain(expectedL3);
      expect(l3.amountChoices).toContain(l3.lossCents);
      expect(l3.amountChoices).toContain(l3.lossCents - l3.deductibleCents);
      expect(l3.amountChoices).toContain(l3.deductibleCents);
      l3Covered.add(l3.covered);
      if (l3.scenarioId !== null) l3Scenarios.add(l3.scenarioId);

      // Level 4: mixes excluded, below-deductible covered ($0), and covered-above claims with varied deductibles.
      const l4 = generateLevel(seed, 4, CONTENT, LOOK);
      expect(l4.difficulty).toBe(4);
      expect(l4.mode).toBe('claim-payout');
      expect(L4_DEDUCTIBLE_POOL[l4.policyType]).toContain(l4.deductibleCents);
      expect(l4.limitCents).toBe(POLICY_LIMIT[l4.policyType]);
      l4DeductiblesByPolicy[l4.policyType].add(l4.deductibleCents);

      const isBelowDeductible = l4.covered && l4.lossCents < l4.deductibleCents;
      const l4Kind = !l4.covered ? 'excluded' : isBelowDeductible ? 'below-deductible' : 'covered-above';
      l4Kinds.add(l4Kind);
      if (isBelowDeductible) l4BelowOffsets.add(l4.deductibleCents - l4.lossCents);

      const expectedL4Scenario = l4.covered ? COVERED_SCENARIO[l4.policyType] : EXCLUDED_SCENARIO[l4.policyType];
      const expectedL4Answer = l4.covered ? Math.max(0, l4.lossCents - l4.deductibleCents) : 0;
      const expectedL4Choices =
        l4Kind === 'below-deductible'
          ? [0, l4.lossCents, l4.deductibleCents, l4.lossCents + l4.deductibleCents]
          : [0, l4.lossCents, l4.lossCents - l4.deductibleCents, l4.deductibleCents];

      expect(l4.scenarioId).toBe(expectedL4Scenario);
      expect(l4.lossCents).toBeGreaterThan(0);
      expect(l4.amountAnswerCents).toBe(expectedL4Answer);
      expect(l4.amountChoices).toHaveLength(4);
      expect(new Set(l4.amountChoices).size).toBe(4);
      expect([...l4.amountChoices].toSorted((a, b) => a - b)).toEqual([...expectedL4Choices].toSorted((a, b) => a - b));
      expect(l4.amountChoices.filter((c) => c === l4.amountAnswerCents)).toHaveLength(1);
    }

    expect(l2AboveOffsets).toEqual(new Set([70_000, 110_000, 160_000, 210_000]));
    expect(l3Covered).toEqual(new Set([true, false]));
    expect(l3Scenarios).toEqual(
      new Set([
        'claim-renters-theft',
        'claim-renters-flood',
        'claim-auto-crash',
        'claim-auto-wear',
        'claim-health-er',
        'claim-health-cosmetic',
      ]),
    );
    expect(l4Kinds).toEqual(new Set(['excluded', 'below-deductible', 'covered-above']));
    expect(l4BelowOffsets).toEqual(new Set([10_000, 15_000, 20_000]));
    expect(l4DeductiblesByPolicy.renters).toEqual(new Set([25_000, 50_000]));
    expect(l4DeductiblesByPolicy.auto).toEqual(new Set([50_000, 75_000, 100_000]));
    expect(l4DeductiblesByPolicy.health).toEqual(new Set([50_000, 100_000, 150_000]));
  });

  it('compares 12-month plan costs accurately across policies, claim states, and winners at level 5', () => {
    const policiesSeen = new Set<string>();
    const hasClaimSeen = new Set<boolean>();
    const claimWinners = new Set<string | null>();
    const noClaimWinners = new Set<string | null>();
    const ordersSeen = new Set<string>();
    const planAPremiumsByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };
    const planADedsByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };
    const premiumDiffsByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };
    const planBDedsByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };
    const claimLossesByPolicy = {
      renters: new Set<number>(),
      auto: new Set<number>(),
      health: new Set<number>(),
    };

    for (let seed = 1; seed <= 180; seed += 1) {
      const l5 = generateLevel(seed, 5, CONTENT, LOOK);
      expect(l5.difficulty).toBe(5);
      expect(l5.mode).toBe('annual-compare');
      expect(l5.covered).toBe(true);
      expect(l5.typeChoices).toEqual([]);
      expect(l5.amountAnswerCents).toBeNull();
      expect(l5.amountChoices).toEqual([]);
      expect(l5.limitCents).toBe(POLICY_LIMIT[l5.policyType]);
      expect(l5.annualCompare).not.toBeNull();
      const cmp = l5.annualCompare;
      if (cmp === null) throw new Error('Expected annualCompare at level 5');

      const pool = L5_SPEC_POOLS[l5.policyType];
      // Plan A always has the higher monthly premium and lower deductible; Plan B is the opposite.
      expect(cmp.planAPremiumCents).toBeGreaterThan(cmp.planBPremiumCents);
      expect(cmp.planBPremiumCents).toBeGreaterThan(0);
      expect(cmp.planADeductibleCents).toBeLessThan(cmp.planBDeductibleCents);
      expect(l5.monthlyPremiumCents).toBe(cmp.planAPremiumCents);
      expect(l5.deductibleCents).toBe(cmp.planADeductibleCents);

      expect(pool.planAPremiums).toContain(cmp.planAPremiumCents);
      expect(pool.planADeductibles).toContain(cmp.planADeductibleCents);
      expect(pool.premiumDiffs).toContain(cmp.planAPremiumCents - cmp.planBPremiumCents);
      expect(pool.planBDeductibles).toContain(cmp.planBDeductibleCents);

      planAPremiumsByPolicy[l5.policyType].add(cmp.planAPremiumCents);
      planADedsByPolicy[l5.policyType].add(cmp.planADeductibleCents);
      premiumDiffsByPolicy[l5.policyType].add(cmp.planAPremiumCents - cmp.planBPremiumCents);
      planBDedsByPolicy[l5.policyType].add(cmp.planBDeductibleCents);

      const expectedScenario = cmp.hasClaim ? COVERED_SCENARIO[l5.policyType] : null;
      const expectedTotalA = cmp.planAPremiumCents * 12 + (cmp.hasClaim ? cmp.planADeductibleCents : 0);
      const expectedTotalB = cmp.planBPremiumCents * 12 + (cmp.hasClaim ? cmp.planBDeductibleCents : 0);
      const expectedAnswer = expectedTotalA < expectedTotalB ? 'plan-a' : 'plan-b';

      expect(l5.scenarioId).toBe(expectedScenario);
      expect(l5.lossCents).toBe(cmp.claimLossCents);
      expect(cmp.hasClaim ? pool.claimLosses : [0]).toContain(cmp.claimLossCents);
      expect(cmp.planATotalYearCents).toBe(expectedTotalA);
      expect(cmp.planBTotalYearCents).toBe(expectedTotalB);
      expect(cmp.planATotalYearCents).not.toBe(cmp.planBTotalYearCents);
      expect(l5.annualAnswer).toBe(expectedAnswer);
      expect(l5.annualChoices).toHaveLength(3);
      expect([...l5.annualChoices].toSorted()).toEqual(['plan-a', 'plan-b', 'same']);

      if (cmp.hasClaim) {
        claimWinners.add(l5.annualAnswer);
        claimLossesByPolicy[l5.policyType].add(cmp.claimLossCents);
      } else {
        noClaimWinners.add(l5.annualAnswer);
      }
      policiesSeen.add(l5.policyType);
      hasClaimSeen.add(cmp.hasClaim);
      ordersSeen.add(l5.annualChoices.join(','));
    }

    expect(policiesSeen).toEqual(new Set(['renters', 'auto', 'health']));
    expect(hasClaimSeen).toEqual(new Set([true, false]));
    expect(claimWinners).toEqual(new Set(['plan-a', 'plan-b']));
    // With zero claims, the lower-premium plan always costs less over 12 months.
    expect(noClaimWinners).toEqual(new Set(['plan-b']));
    expect(ordersSeen.size).toBeGreaterThanOrEqual(4);
    expect(planAPremiumsByPolicy.renters).toEqual(new Set(L5_SPEC_POOLS.renters.planAPremiums));
    expect(planAPremiumsByPolicy.auto).toEqual(new Set(L5_SPEC_POOLS.auto.planAPremiums));
    expect(planAPremiumsByPolicy.health).toEqual(new Set(L5_SPEC_POOLS.health.planAPremiums));
    expect(planADedsByPolicy.renters).toEqual(new Set(L5_SPEC_POOLS.renters.planADeductibles));
    expect(planADedsByPolicy.auto).toEqual(new Set(L5_SPEC_POOLS.auto.planADeductibles));
    expect(planADedsByPolicy.health).toEqual(new Set(L5_SPEC_POOLS.health.planADeductibles));
    expect(premiumDiffsByPolicy.renters).toEqual(new Set(L5_SPEC_POOLS.renters.premiumDiffs));
    expect(premiumDiffsByPolicy.auto).toEqual(new Set(L5_SPEC_POOLS.auto.premiumDiffs));
    expect(premiumDiffsByPolicy.health).toEqual(new Set(L5_SPEC_POOLS.health.premiumDiffs));
    expect(planBDedsByPolicy.renters).toEqual(new Set(L5_SPEC_POOLS.renters.planBDeductibles));
    expect(planBDedsByPolicy.auto).toEqual(new Set(L5_SPEC_POOLS.auto.planBDeductibles));
    expect(planBDedsByPolicy.health).toEqual(new Set(L5_SPEC_POOLS.health.planBDeductibles));
    expect(claimLossesByPolicy.renters).toEqual(new Set(L5_SPEC_POOLS.renters.claimLosses));
    expect(claimLossesByPolicy.auto).toEqual(new Set(L5_SPEC_POOLS.auto.claimLosses));
    expect(claimLossesByPolicy.health).toEqual(new Set(L5_SPEC_POOLS.health.claimLosses));
  });
});
