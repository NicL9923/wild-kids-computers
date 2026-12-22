/**
 * Rules for the GitHub workflows that actionlint does not check. They read the YAML as text,
 * which holds for the plain layout the workflows here use.
 */

/** Actions not pinned to a full commit SHA, which a moved tag could change under us. */
export function unpinnedActions(workflow: string): string[] {
  return [...workflow.matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)]
    .map((match) => match[1] ?? '')
    .filter((action) => !action.startsWith('./') && !/@[0-9a-f]{40}$/.test(action));
}

/** A free standard runner of a public repository: no larger, self-hosted, or grouped runners. */
const STANDARD_RUNNER = /^((ubuntu|windows|macos)-(latest|\d+(\.\d+)?)(-arm)?|macos-\d+-intel)$/;

/** Runner labels that are not standard ones, including those a matrix fills in. */
export function otherRunners(workflow: string): string[] {
  const labels = [...workflow.matchAll(/^\s*runs-on:[ \t]*(.*)$/gm)].map((match) => (match[1] ?? '').trim());
  const matrixRunners = [...workflow.matchAll(/^\s*os:\s*\[(.*)\]$/gm)].flatMap((match) =>
    (match[1] ?? '').split(',').map((label) => label.trim()),
  );
  return [...labels.filter((label) => label !== '${{ matrix.os }}'), ...matrixRunners].filter(
    (label) => !STANDARD_RUNNER.test(label),
  );
}

/** The ids of a workflow's jobs. */
function jobIds(workflow: string): string[] {
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n'));
  return [...jobs.matchAll(/^ {2}([\w-]+):$/gm)].map((match) => match[1] ?? '');
}

/** The jobs a job names in its own `needs` list. */
export function jobNeeds(workflow: string, job: string): string[] {
  const from = workflow.indexOf(`\n  ${job}:\n`);
  if (from === -1) return [];
  // The job ends where the next one starts, so it never borrows that job's list.
  const rest = workflow.slice(from + job.length + 5);
  const next = rest.search(/^ {2}[\w-]+:$/m);
  const body = next === -1 ? rest : rest.slice(0, next);
  return /^ {4}needs: \[(.*)\]$/m.exec(body)?.[1]?.split(', ') ?? [];
}

/** Jobs that `gate` does not wait for, and so would pass without them. */
export function jobsOutsideGate(workflow: string, gate: string, after: readonly string[]): string[] {
  const needs = jobNeeds(workflow, gate);
  return jobIds(workflow).filter((job) => job !== gate && !after.includes(job) && !needs.includes(job));
}
