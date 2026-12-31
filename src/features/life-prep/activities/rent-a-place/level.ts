import { createRandom } from '../../../../core/activityKit/random.ts';
import type { ContentBand, LookBand } from '../../../../core/bands.ts';
import { buildAmountChoices } from '../../shared/distractors.ts';

type SafeClauseId = 'safe-notice' | 'safe-deposit' | 'safe-repairs' | 'safe-rent-date' | 'safe-walkthrough';
type RiskyClauseId =
  | 'risky-no-deposit'
  | 'risky-enter-anytime'
  | 'risky-all-repairs'
  | 'risky-auto-renew'
  | 'risky-wire-sight-unseen';
export type LeaseClauseId = SafeClauseId | RiskyClauseId;
export type UnitId = 'elm' | 'oak' | 'pine';

export interface RentLevel {
  readonly difficulty: number;
  readonly unit: UnitId;
  readonly monthlyRentCents: number;
  readonly securityDepositCents: number;
  readonly keyFeeCents: number;
  readonly utilitiesCents: number;
  readonly mode: 'clause-only' | 'move-in-only' | 'move-in-and-clause' | 'monthly-and-clause';
  readonly costAnswerCents: number | null;
  readonly costChoices: readonly number[];
  readonly clauses: readonly LeaseClauseId[];
  readonly riskyClause: RiskyClauseId;
}

const SAFE_CLAUSES: readonly SafeClauseId[] = [
  'safe-notice',
  'safe-deposit',
  'safe-repairs',
  'safe-rent-date',
  'safe-walkthrough',
];

const CORE_RISKY: readonly RiskyClauseId[] = ['risky-no-deposit', 'risky-enter-anytime', 'risky-all-repairs'];
const SUBTLE_RISKY: readonly RiskyClauseId[] = ['risky-auto-renew', 'risky-wire-sight-unseen'];

/**
 * Generates a pure Cedar Creek lease & move-in level.
 * - L1: Spot a core risky clause in the pretend lease (deposit, anytime entry, or repair shifting).
 * - L2: Sum upfront move-in cash (first month rent + security deposit + fee).
 * - L3: Two-step round: sum move-in cash, then spot the risky lease clause.
 * - L4: Two-step round: add rent + separate utilities for true monthly total, then spot the risky clause.
 * - L5 (past): Two-step round with subtle red flags (auto-renew trap or sight-unseen wire scam).
 */
export function generateLevel(
  seed: number,
  difficulty: number,
  _contentBand?: ContentBand,
  _lookBand?: LookBand,
): RentLevel {
  const rng = createRandom(seed);
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const unit = rng.pick<UnitId>(['elm', 'oak', 'pine']);

  const monthlyRentCents =
    unit === 'pine'
      ? rng.pick([65_000, 70_000])
      : unit === 'elm'
        ? rng.pick([85_000, 95_000])
        : rng.pick([105_000, 115_000]);
  const securityDepositCents =
    level >= 4 ? monthlyRentCents : rng.pick([monthlyRentCents, Math.round(monthlyRentCents / 2)]);
  const keyFeeCents = level >= 2 ? rng.pick([3_500, 5_000, 7_500]) : 0;
  const utilitiesCents = rng.pick([11_000, 13_500, 16_000]);

  const riskyPool: readonly RiskyClauseId[] =
    level === 5 ? SUBTLE_RISKY : level >= 3 ? [...CORE_RISKY, ...SUBTLE_RISKY] : CORE_RISKY;
  const riskyClause = rng.pick(riskyPool);
  const safePick = rng.sample(SAFE_CLAUSES, 3);
  const clauses = rng.shuffle<LeaseClauseId>([riskyClause, ...safePick]);

  const mode: RentLevel['mode'] =
    level === 1
      ? 'clause-only'
      : level === 2
        ? 'move-in-only'
        : level === 4
          ? 'monthly-and-clause'
          : 'move-in-and-clause';

  const moveInTotal = monthlyRentCents + securityDepositCents + keyFeeCents;
  const monthlyTotal = monthlyRentCents + utilitiesCents;

  const costAnswerCents = mode === 'clause-only' ? null : mode === 'monthly-and-clause' ? monthlyTotal : moveInTotal;

  const costChoices =
    costAnswerCents === null
      ? []
      : buildAmountChoices({
          rng,
          answer: costAnswerCents,
          candidates:
            mode === 'monthly-and-clause'
              ? [monthlyRentCents, moveInTotal, monthlyTotal + keyFeeCents, monthlyTotal - 5_000]
              : [
                  monthlyRentCents + securityDepositCents,
                  monthlyRentCents * 2 + utilitiesCents,
                  monthlyRentCents + keyFeeCents,
                  moveInTotal + 10_000,
                ],
          fallbackStepCents: 5_000,
          count: 4,
        });

  return {
    difficulty: level,
    unit,
    monthlyRentCents,
    securityDepositCents,
    keyFeeCents,
    utilitiesCents,
    mode,
    costAnswerCents,
    costChoices,
    clauses,
    riskyClause,
  };
}
