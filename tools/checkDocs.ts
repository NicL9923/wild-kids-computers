import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

// Historical records and generated transcripts grow independently of the reference guides.
const records = new Set([
  'docs/curriculum-comparison.md',
  'docs/curriculum-comparison/00-inventory.md',
  'docs/curriculum-comparison/01-math.md',
  'docs/curriculum-comparison/02-literacy.md',
  'docs/curriculum-comparison/03-computing.md',
  'docs/curriculum-comparison/04-science-health.md',
  'docs/curriculum-comparison/05-social-arts.md',
  'docs/curriculum-comparison/06-advanced.md',
  'docs/curriculum-comparison/07-early-and-method.md',
  'docs/curriculum-comparison/08-build-plan.md',
  'docs/decisions.md',
  'docs/research.md',
  'docs/voice-round-trip.md',
  'docs/voice-round-trip-es.md',
]);

export function checkDocs(root: string, input: unknown): string[] {
  const budgets = z.record(z.string(), z.int().positive()).parse(input);
  const names = Object.keys(budgets);
  const problems: string[] = [];
  if (names.some((name, index) => index > 0 && name < (names[index - 1] ?? ''))) {
    problems.push('Sort tools/docBudgets.json by path.');
  }
  const files = new Set(['AGENTS.md', 'README.md']);
  function visit(dir: string): void {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = dir + '/' + entry.name;
      if (entry.isSymbolicLink()) problems.push(file + ' must not be a symlink.');
      else if (entry.isDirectory()) visit(file);
      else if (file.endsWith('.md') && !records.has(file)) files.add(file);
    }
  }
  if (lstatSync(path.join(root, 'docs')).isDirectory()) visit('docs');
  else problems.push('docs must be a regular directory.');
  for (const file of names) {
    if (!files.has(file)) problems.push(file + ' has a stale word budget.');
  }
  for (const file of files) {
    const fullPath = path.join(root, file);
    const limit = budgets[file];
    if (!lstatSync(fullPath).isFile()) {
      problems.push(file + ' must be a regular file.');
    } else if (limit === undefined) {
      problems.push(file + ' needs a word budget in tools/docBudgets.json.');
    } else {
      const count = readFileSync(fullPath, 'utf8').match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu)?.length ?? 0;
      if (count > limit) problems.push(`${file} has ${count} words, above its budget of ${limit}.`);
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = checkDocs(process.cwd(), JSON.parse(readFileSync('tools/docBudgets.json', 'utf8')));
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(
      'Edit in place, link to config, and keep change rationale in the PR. Preserve requirements and safety rules. Explain any budget increase in the PR.',
    );
    process.exitCode = 1;
  }
}
