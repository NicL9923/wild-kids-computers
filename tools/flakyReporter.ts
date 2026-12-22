import { appendFileSync } from 'node:fs';
import path from 'node:path';
import type { FullConfig, Reporter, Suite, TestCase } from '@playwright/test/reporter';

/**
 * A retry turns a flaky test into a green run, so CI would never say it happened. This reporter
 * names every test that failed and then passed: as an annotation, in the job summary, and as the
 * step output `flaky=true`, which .github/workflows/ci.yml reads to keep the traces.
 */
export default class FlakyReporter implements Reporter {
  private suite: Suite | undefined;
  private rootDir = '';

  onBegin(config: FullConfig, suite: Suite): void {
    this.rootDir = config.configFile === undefined ? config.rootDir : path.dirname(config.configFile);
    this.suite = suite;
  }

  onEnd(): void {
    const flaky = this.suite?.allTests().filter((test) => test.outcome() === 'flaky') ?? [];
    if (flaky.length === 0) return;
    const lines = flaky.map((test) => this.describe(test));
    for (const { file, line, title, error } of lines) {
      console.log(
        `::warning file=${file},line=${String(line)},title=Flaky test::${title} passed only on retry. ${error}`,
      );
    }
    const summary = process.env['GITHUB_STEP_SUMMARY'];
    if (summary !== undefined) {
      const rows = lines.map(({ file, line, title, error }) => `| ${file}:${String(line)} | ${title} | ${error} |`);
      appendFileSync(
        summary,
        [
          `### ${String(flaky.length)} flaky`,
          '',
          'Failed, then passed on retry. The traces are in the results artifact of this job.',
          '',
          '| Where | Test | First failure |',
          '| --- | --- | --- |',
          ...rows,
          '',
        ].join('\n'),
      );
    }
    const output = process.env['GITHUB_OUTPUT'];
    if (output !== undefined) appendFileSync(output, 'flaky=true\n');
  }

  printsToStdio(): boolean {
    return false;
  }

  /** One line of plain text each: a table cell and an annotation both break on newlines. */
  private describe(test: TestCase): { file: string; line: number; title: string; error: string } {
    const failed = test.results.find((result) => result.status !== 'passed' && result.status !== 'skipped');
    const message = failed?.error?.message ?? failed?.status ?? '';
    const plain = (text: string) =>
      text
        // oxlint-disable-next-line no-control-regex -- Playwright colors its error messages.
        .replaceAll(/\u001b\[[\d;]*m/g, '')
        .split('\n')[0]
        ?.replaceAll('|', '/') ?? '';
    return {
      file: path.relative(this.rootDir, test.location.file).split(path.sep).join('/'),
      line: test.location.line,
      title: plain(test.titlePath().slice(3).join(' > ')),
      error: plain(message),
    };
  }
}
