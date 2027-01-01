import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { CONTENT_SECURITY_POLICY_META } from './electron/main/contentSecurityPolicy.ts';
import { hoverNeedsPointer } from './tools/hoverNeedsPointer.ts';
import { buildNotices, NOTICES_FILE_NAME } from './tools/notices.ts';
import { timezoneForMode } from './tools/test/timezones.ts';
import { voiceClips } from './tools/voiceClipsPlugin.ts';

/** Puts the content security policy into the production index.html, for the browser build. */
function contentSecurityPolicyMeta(): Plugin {
  return {
    name: 'wkc-content-security-policy-meta',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY_META },
        injectTo: 'head-prepend',
      },
    ],
  };
}

/** The notices text, or an error that names every missing notice. */
function generateNotices(): string {
  const { text, problems } = buildNotices(process.cwd());
  if (problems.length > 0) {
    throw new Error(
      `Third-party notices are incomplete:\n${problems.map((p) => `  ${p.where} ${p.detail}`).join('\n')}`,
    );
  }
  return text;
}

/**
 * Writes the third-party notices from tools/notices.ts into the build, and serves them in dev, so
 * the parent corner can show them. A build with a missing notice fails here as well as in
 * check:notices. A second copy goes to dist/notices/ for electron-builder to put beside the
 * program files; an extraResources source inside the app's own files would leave app.asar.
 */
function thirdPartyNotices(): Plugin {
  let text = '';
  return {
    name: 'wkc-third-party-notices',
    apply: 'build',
    generateBundle() {
      text = generateNotices();
      this.emitFile({ type: 'asset', fileName: NOTICES_FILE_NAME, source: text });
    },
    writeBundle(options) {
      const dir = path.resolve(options.dir ?? 'dist/renderer', '..', 'notices');
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, NOTICES_FILE_NAME), text);
    },
  };
}

/** Serves the notices on the dev server, where the parent corner fetches them the same way. */
function thirdPartyNoticesInDev(): Plugin {
  return {
    name: 'wkc-third-party-notices-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(`/${NOTICES_FILE_NAME}`, (_request, response) => {
        response.setHeader('content-type', 'text/plain; charset=utf-8');
        response.end(generateNotices());
      });
    },
  };
}

/** The day of this build, for the parent corner. A reproducible build sets SOURCE_DATE_EPOCH. */
function buildDate(): string {
  const epoch = process.env['SOURCE_DATE_EPOCH'];
  const built = epoch === undefined ? new Date() : new Date(Number(epoch) * 1000);
  return built.toISOString().slice(0, 10);
}

export default defineConfig(({ mode }) => {
  // Workers inherit TZ from this process, so set it before Vitest starts them.
  if (process.env.VITEST !== undefined) process.env.TZ = timezoneForMode(mode);

  // The iPhone and iPad app bundles the same renderer; only its folder differs.
  const outDir = mode === 'touch' ? 'dist/touch' : 'dist/renderer';
  return {
    // Relative asset URLs, so one build runs under app://bundle/ and as a static site.
    base: './',
    define: { WK_BUILD_DATE: JSON.stringify(buildDate()) },
    plugins: [
      react(),
      tailwindcss(),
      voiceClips(),
      contentSecurityPolicyMeta(),
      thirdPartyNotices(),
      thirdPartyNoticesInDev(),
    ],
    // The paint studio's effect worker imports the paint registry, whose font tables load lazily,
    // so the worker is a module that can split chunks.
    worker: { format: 'es' },
    css: mode === 'touch' ? { postcss: { plugins: [hoverNeedsPointer()] } } : {},
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'strings-shared',
                // Keep small shared string catalogs together so lazy translation overlays do not
                // fragment them into separate startup script requests.
                test: /src\/core\/strings\/shared\/(?:controls|feedback|colors|shapes|days|months|ordinals|letterNames|letterSounds|numbers|index)\.ts$/,
              },
              {
                name: 'strings-shell',
                // Keep small home/shell string catalogs together so lazy Spanish translation
                // overlays do not split each one into its own startup script request.
                test: /src\/(?:app\/(?:home|i18n|one-button|parent-gate|profile-choice|profiles|shell|start)|platform)\/strings\.ts$/,
              },
              {
                name: 'strings-activities',
                // AreaScreen already loads every activity's catalog via src/registry/activities.ts.
                // Grouping them prevents lazy translation overlays from splitting each one into
                // its own extra startup script request.
                test: /src\/(?:activityShell(?:\/deeper)?|features\/[^/]+\/(?:activities|lessons)\/[^/]+)\/strings\.ts$/,
              },
              {
                name: 'activity-definitions',
                includeDependenciesRecursively: false,
                // The registry loads every definition with the first area screen. Keeping the
                // registry itself in the same chunk avoids a circular chunk between activities.ts
                // and activity-definitions when Rolldown hoists shared activity data into the
                // registry chunk.
                test: /(?:src\/registry\/activities|src\/features\/[^/]+\/(?:(?:activities|lessons)\/[^/]+\/(?:activity|level)|town\/(?:cedarCreek|money)|shared\/distractors))\.ts$/,
              },
            ],
          },
        },
      },
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', 'electron/**/*.test.ts', 'tools/**/*.test.ts'],
      // Stryker instruments every mutant and records coverage per test, which makes heavy level
      // tests several times slower. The mutation run sets WKC_MUTATION so they are not cut off.
      // Otherwise 15 seconds: the first test of a shell file loads the whole app, which takes over
      // 5 on a machine that is busy with other work.
      testTimeout: process.env['WKC_MUTATION'] === '1' ? 60_000 : 15_000,
      setupFiles: ['tools/test/pinTimezone.ts'],
      restoreMocks: true,
      unstubEnvs: true,
      unstubGlobals: true,
      coverage: {
        provider: 'v8',
        include: ['src/**', 'electron/**', 'tools/**'],
        exclude: [
          '**/*.test.{ts,tsx}',
          '**/testing/**',
          'tools/test/**',
          'src/main.tsx',
          '**/*.md',
          '**/*.py',
          '**/*.sh',
          '**/*.conf',
        ],
        reporter: ['text-summary', 'html', 'json-summary'],
        thresholds: {
          statements: 85,
          branches: 78,
          functions: 84,
          lines: 87,
        },
      },
    },
  };
});
