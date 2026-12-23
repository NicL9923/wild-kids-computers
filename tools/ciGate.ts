/**
 * The decision of the one required check, "CI passed". The ci-passed job in ci.yml runs this with
 * `toJSON(needs)` in NEEDS. It uses only Node's own modules, so the job needs no npm ci.
 */

export interface NeededJob {
  readonly result: string;
  readonly outputs?: Readonly<Record<string, string>>;
}

/** Jobs that run for every change, documentation included. */
const ALWAYS_RUN = new Set(['changes', 'static']);

/**
 * Why the check fails, one line each. Every job must succeed. Only a change that the changes job
 * called documentation may skip the others, so a broken condition cannot pass by skipping.
 */
export function gateProblems(needs: Readonly<Record<string, NeededJob>>): string[] {
  const problems = [...ALWAYS_RUN].filter((job) => !(job in needs)).map((job) => `${job} did not run`);
  const code = needs.changes?.outputs?.code;
  if (needs.changes?.result === 'success' && code !== 'true' && code !== 'false') {
    problems.push('changes did not say whether code changed');
  }
  for (const [job, { result }] of Object.entries(needs)) {
    const skippable = code === 'false' && !ALWAYS_RUN.has(job);
    if (result !== 'success' && !(skippable && result === 'skipped')) problems.push(`${job}: ${result}`);
  }
  return problems;
}

/** Whether the text of `toJSON(needs)` has the shape the gate reads. */
function isNeeds(value: unknown): value is Record<string, NeededJob> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every(
      (job: unknown) => typeof job === 'object' && job !== null && 'result' in job && typeof job.result === 'string',
    )
  );
}

if (import.meta.main) {
  const needs: unknown = JSON.parse(process.env.NEEDS ?? '{}');
  if (!isNeeds(needs)) throw new Error('NEEDS must be the toJSON of the needs context.');
  const problems = gateProblems(needs);
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log('Every job that had to run passed.');
}
