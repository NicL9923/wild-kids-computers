import path from 'node:path';
import { defineConfig } from '@playwright/test';
import { requireQueueSlot } from './tools/heavyQueue.ts';

requireQueueSlot(process.argv.slice(2));

/** The preview server's port. Set it when another checkout on this machine already serves 4173. */
const BROWSER_PORT = Number(process.env['WKC_E2E_PORT'] ?? 4173);

/**
 * Whether the requested Playwright projects need the static preview server for dist/renderer.
 * Only an explicit `--project` list limited to `electron` skips it; wildcards, no flag, or any
 * other project keep it running.
 */
function needsWebServer(argv: readonly string[]): boolean {
  const projects: string[] = [];
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--') break;
    if (arg === '--project') {
      while (index + 1 < argv.length) {
        const next = argv[index + 1];
        if (next === undefined || next.startsWith('-')) break;
        projects.push(next);
        index++;
      }
    } else if (arg?.startsWith('--project=')) {
      projects.push(arg.slice('--project='.length));
    }
  }
  return projects.length === 0 || projects.some((name) => name !== 'electron');
}

const useWebServer = needsWebServer(process.argv.slice(2));

/**
 * Two projects:
 * - electron: drives the built Electron app through e2e/support/launchApp.ts. Run it with
 *   `npm run e2e`, under `xvfb-run -a` on a machine without a display.
 * - browser: loads the static renderer build in Chromium. Run it with `npm run e2e:browser`.
 * - webkit: the touch specs again in WebKit, the engine the iPhone and iPad app runs. Run it
 *   with `npx playwright test --project=webkit` after `npm run build` and `npm run build:touch`.
 *
 * Both npm scripts build first, so a test never runs against a stale dist/.
 */
export default defineConfig({
  forbidOnly: process.env.CI !== undefined,
  retries: process.env.CI !== undefined ? 1 : 0,
  // One Electron app at a time keeps the virtual display and CPU predictable.
  workers: 1,
  reporter:
    process.env.CI !== undefined
      ? [['list'], ['html', { open: 'never' }], [path.resolve(import.meta.dirname, 'tools/flakyReporter.ts')]]
      : [['list']],
  timeout: 30_000,
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'electron',
      testDir: './e2e',
      testIgnore: ['browser/**'],
    },
    {
      name: 'browser',
      testDir: './e2e/browser',
      use: { browserName: 'chromium', baseURL: `http://127.0.0.1:${BROWSER_PORT}` },
    },
    {
      name: 'webkit',
      testDir: './e2e/browser',
      testMatch: 'touch.spec.ts',
      use: { browserName: 'webkit', baseURL: `http://127.0.0.1:${BROWSER_PORT}` },
    },
  ],
  // Serves dist/renderer for the browser project; omitted when only the electron project runs.
  ...(useWebServer
    ? {
        webServer: {
          command: `npx vite preview --port ${BROWSER_PORT} --strictPort`,
          url: `http://127.0.0.1:${BROWSER_PORT}`,
          reuseExistingServer: process.env.CI === undefined,
          timeout: 30_000,
        },
      }
    : {}),
});
