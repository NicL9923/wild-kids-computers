# Wild Kids - Computers

A free, offline desktop app where children aged 3 to 12 learn to use a computer by playing and painting. Electron, TypeScript, React 19, Vite, Tailwind CSS v4, and npm on Node. No Bun, no Rust, no Effect library.

## Repo index

| Path                                                     | What it holds                                                                                 |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [docs/spec.md](docs/spec.md)                             | What the app does, the hard rules, and the definition of done for an activity                 |
| [docs/architecture.md](docs/architecture.md)             | How the code is organized. Read it before adding an activity, tool, effect, string, or asset. |
| [docs/adding-an-activity.md](docs/adding-an-activity.md) | The how-to for a new activity, with copyable skeletons and its definition of done             |
| [docs/research.md](docs/research.md)                     | The evidence behind the design rules                                                          |
| [docs/decisions.md](docs/decisions.md)                   | Choices the spec left open, and why each went the way it did                                  |
| [docs/curriculum.md](docs/curriculum.md)                 | Field Guide curriculum: lessons, projects, coloring pages, and labs                           |
| [docs/ios.md](docs/ios.md)                               | The iPhone and iPad app: build, native host, and checks                                       |
| `electron/`                                              | Main process and preload                                                                      |
| `src/core/`                                              | Paint engine, activity kit, curriculum, storage, strings. No React, no Electron.              |
| `src/core/curriculum/`                                   | Shared curriculum catalog, progress, and lab logic                                            |
| `src/features/`                                          | One directory per area of the app                                                             |
| `src/features/field-guide/`                              | Field Guide screens, coloring pages, and interactive labs                                     |
| `ios/`                                                   | iPhone and iPad app project. It bundles the same renderer, built into `dist/touch`            |
| `assets/`                                                | Fonts, emoji, voice clips, art. Every file has a license entry.                               |
| `e2e/`                                                   | Playwright tests against the Electron app                                                     |
| `tools/`                                                 | Build, check, and generation scripts                                                          |
| `tools/packaging/`                                       | Linux package checks in containers, the packaged smoke launch, and the release scripts        |
| `packaging/`                                             | Linux install scripts, the AUR package, and the release notes template                        |
| `build/`                                                 | The app icon for each system, drawn by `npm run icon:render`. Do not edit by hand.            |
| `.github/agents/review-agent.md`                         | The pre-merge review prompt                                                                   |

## Hard rules

The spec lists eight hard rules. These are the ones a code change breaks most easily.

1. **No network.** Do not add a dependency that makes a network request at runtime. Do not add an HTTP client, analytics, crash reporting, or an updater. `npm run check` fails on a denied package.
2. **Original work only.** Copy no code, art, sound, text, or names from GCompris or Tux Paint. Do not open their source or assets while working here.
3. **Every asset has a license entry.** Add the `LICENSES.json` entry, by file name, in the same change as the file. Allowed licenses are MIT, Apache-2.0, CC0-1.0, CC-BY-4.0, and OFL-1.1.
4. **No manipulative design.** No stars, points, badges, streaks, leaderboards, countdown clocks, or prompts to keep playing. No character nags or shows disappointment.
5. **Every instruction is spoken.** No activity for ages 3 to 5 requires reading. Each instruction has a replay control.
6. **One learning goal per activity.** Remove animation and sound that do not serve the goal or give feedback on the child's action.
7. **Click before drag.** Every drag uses `useCarry`, which also supports click to pick up and click to place. Double-click and right-click appear only in the activities that teach them.
8. **The renderer has no Node access.** Context isolation and the sandbox stay on. The renderer reaches the system only through `PlatformBridge`. Lint refuses Node modules, Node globals, and network calls in `src/`.

When two requirements compete, the youngest band wins.

## Conventions

- TypeScript `strict`. No `any` and no non-null assertion without a comment that says why it is safe.
- Module files are camelCase. Component files are PascalCase `.tsx`. Feature and activity directories are kebab-case.
- `src/core/` imports nothing from React, Electron, or `src/` outside `src/core/`. A lint rule enforces this.
- Add items by file convention, never by editing a central list. See "Discovery instead of central lists" in the architecture file.
- Every user-facing string goes through `defineStrings`. No string literals in JSX.
- Sizes, colors, and durations come from tokens in `src/styles/tokens.css`. The smallest target size is the token `--wk-target-min`.
- Activities use `kit.scope` for timers, listeners, and sound. Never the global timer functions.
- Pin exact dependency versions. Verify the current version with `npm view` before adding one.
- Every `switch` over a union names each case. A real catch-all has an `oxlint-disable-next-line` comment that says why.
- Pin GitHub Actions by commit SHA. `tools/workflows.test.ts` checks that, free runners only, and that the `CI passed` job waits for every job. Require only that job on `main`.

## Image comparison method

The paint engine is a software rasterizer over typed arrays with no browser, GPU, or system font involved. Paint tests run in Node and compare each result with a golden PNG exactly. The same pixels come out on a developer machine and in CI. `npm run paint:goldens` rewrites goldens. Look at every changed golden before you commit it.

End-to-end screenshots are for human and agent review. No test compares them.

## Commands

Use the Node version pinned in [`.node-version`](.node-version) and `engines`. `.npmrc` sets `engine-strict` and `save-exact`, so npm will not install with another Node version and always saves exact versions. `npm run` warns under another version.

On NicolasDESKTOP and LaptopServer, the two `e2e` scripts take a slot in the job queue all projects share. Run other Playwright, mutation and `dist` commands through `~/.agents/tools/linux-heavy-lock.sh`.

| Command                                               | What it does                                                                                                                                                                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                                         | Vite dev server and Electron together. Renderer changes hot-reload. Restart for main or preload changes.                                                                                                                                         |
| `npm run build`                                       | `check:licenses`, then the renderer into `dist/renderer`, `check:build-assets`, and the main process and preload into `dist/electron`                                                                                                            |
| `npm run build:touch`                                 | `check:licenses`, then the renderer again into `dist/touch`, for iPhone and iPad, and `check:build-assets dist/touch`                                                                                                                            |
| `npm run lint`                                        | Oxlint with type-aware rules and the repository rules in `.oxlintrc.json`                                                                                                                                                                        |
| `npm run knip`                                        | Unused files, exports, and dependencies                                                                                                                                                                                                          |
| `npm run format` / `npm run format:check`             | Oxfmt over TypeScript, JavaScript, CSS, JSON, Markdown, and YAML                                                                                                                                                                                 |
| `npm run typecheck`                                   | `tsrs -b` over every TypeScript project. Lint does not replace it: Oxlint checks each file under one tsconfig, so a file that two projects share is not checked under the other                                                                  |
| `npm test`                                            | Vitest, in UTC, including the registry test over every activity. `npm run test:watch` reruns on change. `npm run test:coverage` adds coverage, as CI does                                                                                        |
| `npm run test:tz`                                     | The unit tests again in `Asia/Tokyo`                                                                                                                                                                                                             |
| `npm run check`                                       | Dependency deny list and license allow list, Node pins, then `check:licenses`, `check:voice`, `check:strings`, and `check:notices`                                                                                                               |
| `npm run check:docs`                                  | Check the [reference documentation word budgets](tools/docBudgets.json).                                                                                                                                                                         |
| `npm run check:voice`                                 | Fails when a spoken string has no clip in `assets/voice/en/` or `assets/voice/es/`, a clip matches no string, or two texts share a hash                                                                                                          |
| `npm run check:strings`                               | Duplicate namespaces, reward, pressure, and scolding words, and the reference app names in strings and file names                                                                                                                                |
| `npm run e2e`                                         | Build, then Playwright against Electron                                                                                                                                                                                                          |
| `npm run e2e:browser`                                 | Build the desktop and touch renderers, then run Playwright in Chromium. `WKC_E2E_PORT` moves its server off port 4173                                                                                                                            |
| `npm run mutation`                                    | Stryker over the [mutation scopes](tools/mutationScopes.ts). CI runs them weekly, not on pull requests.                                                                                                                                          |
| `npm run dist`                                        | Build, then unsigned installers for this operating system in `release/`. Linux needs `bsdtar` and `rpmbuild`. `tools/packaging/README.md` lists the checks to run on them.                                                                       |
| `npm run icon:render`                                 | Draws the app icon from `assets/art/app-icon/` into `build/`. A unit test fails when the sources change without it.                                                                                                                              |
| `npm run perf`                                        | The paint engine benchmark, then timings in the built app at 1920 by 1080: start to home map, first area screen, frame pacing, fill latency, and memory. Prints numbers and gates nothing. `WKC_PERF_MINUTES` sets the memory run, 5 by default. |
| `npm run paint:goldens`                               | Rewrites changed paint goldens. Look at every changed image before you commit it.                                                                                                                                                                |
| `npm run voice:generate`                              | Makes the missing voice clips with Kokoro-82M. Needs `npm ci --prefix tools/voice` once and ffmpeg. See `tools/voice/README.md`.                                                                                                                 |
| `npm run voice:round-trip`                            | Transcribes every clip with speech recognizers and writes `docs/voice-round-trip.md`. Needs the Python environment in `tools/voice/README.md`.                                                                                                   |
| `npm run coloring:render`, `npm run coloring:regions` | `coloring:render` makes masks from changed coloring page SVGs. `coloring:regions -- <page-id>` prints a page's regions.                                                                                                                          |

During parallel work a feature branch does not generate clips, so `check:voice` lists the strings it added until the coordinator generates them on the integration branch.

After `npm ci`, run `node node_modules/electron/install.js` once. Electron otherwise downloads its binary on first launch, and parallel test workers race to unpack it.

Electron tests need a display. On a machine without one, run them under `xvfb-run -a -s "-screen 0 1920x1200x24"`. The default virtual screen is smaller than 1920 by 1080 and clips the large review window. The first `npm run e2e:browser` on a machine needs `npx playwright install chromium`. CI also runs the touch specs in WebKit: after both builds, `npx playwright test --project=webkit`. Where Playwright's WebKit lacks a system library, run that in the `mcr.microsoft.com/playwright` image of the same version.

The pre-commit hook runs lint-staged, which formats staged files and lints scripts. Lint the workflows with actionlint: `docker run --rm -v "$PWD:/repo:ro" -w /repo rhysd/actionlint:1.7.12`.

Rules that Oxlint cannot express run as unit tests in `tools/sourceRules.test.ts`: custom properties that stylesheets read but nothing sets, `src/core/` imports that leave `src/core/` by path, string literals in user-facing JSX attributes such as `aria-label`, `alt`, and `title`, and route paths written outside their owner's `paths.ts`.

## Project workflow

- Before opening a PR (skip only for typo-level changes), run an independent review of the full branch diff following `.github/agents/review-agent.md` using the global model policy in `AGENTS.global.md`, and address findings first.
