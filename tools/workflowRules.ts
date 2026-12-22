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
const STANDARD_RUNNER = /^(ubuntu|windows|macos)-(latest|\d+(\.\d+)?)(-arm)?$/;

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

/** Jobs that `gate` does not wait for, and so would pass without them. */
export function jobsOutsideGate(workflow: string, gate: string, after: readonly string[]): string[] {
  const body = workflow.slice(workflow.indexOf(`\n  ${gate}:\n`));
  const needs = /^ {4}needs: \[(.*)\]$/m.exec(body)?.[1]?.split(', ') ?? [];
  return jobIds(workflow).filter((job) => job !== gate && !after.includes(job) && !needs.includes(job));
}
