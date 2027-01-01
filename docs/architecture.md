# Architecture

This file is the build contract for milestone 1. The [product spec](spec.md) says what the app does. This file says how the code is organized so that many contributors can add activities, tools, and effects without editing the same files.

When this file and the code disagree, fix one of them in the same change.

## Process model

| Process  | Code                | Rules                                                                                                                                                                                   |
| -------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Main     | `electron/main/`    | Owns the window, the `app://` protocol, the network block, file storage, export, print, and kiosk lock.                                                                                 |
| Preload  | `electron/preload/` | Exposes one object, `window.wkBridge`, through `contextBridge`, and installs the file guards before any page script runs. It contains no other logic beyond forwarding typed IPC calls. |
| Renderer | `src/`              | React app. No Node access. Context isolation and the sandbox stay on.                                                                                                                   |

The renderer loads from `app://bundle/index.html`. The main process serves that scheme from the packaged renderer build. The app never loads `file://` or `http://` content, except the Vite dev server on `localhost` when the app is unpackaged and `WKC_DEV_SERVER_URL` is set.

The main process registers `app` as a privileged scheme with `standard`, `secure`, `supportFetchAPI`, `corsEnabled`, and `stream`. Module scripts, `fetch` of voice clips, and media playback need those.

### Content security policy

The `app://` handler sends this policy as a response header. The production renderer build also carries it as a `<meta>` tag, so the browser build has it too. The dev server does not carry it.

```
default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; sandbox allow-scripts allow-same-origin allow-forms
```

Inline styles are allowed because Radix adds `<style>` tags for scroll locking. No source outside the bundle is allowed anywhere. `frame-ancestors` and `sandbox` work only as a header, so the `<meta>` tag leaves them out. The sandbox leaves out `allow-downloads` and `allow-modals`, so the page cannot start a download, print with `window.print()`, or open `alert`, `confirm`, or `prompt`.

### Keyboard and clipboard ownership

- The main process sets an application menu with only the edit commands, which macOS needs for text fields. On macOS, Undo and Redo from the menu bar go to the page over `MENU_COMMAND_CHANNEL`, and `src/app/menuCommands.ts` replays them as the shortcut on the focused element, so an activity's own text model handles them instead of the browser's undo. Windows and Linux hide the menu bar and keep the plain edit role. It blocks reload, quit, zoom, developer tools, and the Windows close keys Alt+F4 and Ctrl+F4 in `before-input-event` unless the app runs unpackaged in dev. Ctrl or Command plus W reaches the page, because the toy desktop teaches it as Close; the menu has no close accelerator, so the real window never closes from it. A unit test checks every shortcut the toy desktop menus show against the block on each system. The zoom guard preserves the [window fit](#window). Pinch zoom is limited to 1 after each page load because Electron needs a frame before accepting the limit.
- The app never reads the system clipboard, and copy, cut, and paste never write it. `src/app/` handles `copy`, `cut`, and `paste` events at the document root and routes them to an in-app toy clipboard. An adult's copied password cannot land in a toy app, and a child's text cannot leave the app. Text inside an element marked `data-no-copy`, such as the pretend password in Secrets stay secret, is never copied or cut, even by a Select all that reaches over it.
- The one write is `support.copyDetails`, behind the parent gate. It takes no argument and copies the bridge's support log.
- The app root cancels every `dragstart`, so images do not produce ghost drags.
- Spellcheck is off.

### Network block

All of these apply at once. Each has a test.

1. `session.webRequest.onBeforeRequest` cancels every request whose URL is not `app://bundle/...`, `blob:` or `data:` created by the app. `devtools://...` and the dev server origin, including its `ws:` socket, are allowed only in unpackaged dev runs.
2. Chromium switches turn off background networking, component updates, hyperlink auditing pings, and DNS resolution for every host name except the dev server's in a dev run. WebRTC is limited to `disable_non_proxied_udp` through `webContents.setWebRTCIPHandlingPolicy`, because the Chromium switch for it has no effect in Electron 45.
3. The session uses a proxy that does not exist (`fixed_servers` mode, `<-loopback>` bypass), so a request that slips past the filter fails closed, including one to this machine. Dev runs bypass the proxy for the dev server only.
4. The spellchecker is off and its dictionary download URL points nowhere.
5. The content security policy above.
6. `will-navigate`, `will-redirect`, `setWindowOpenHandler`, and `will-attach-webview` deny everything.
7. Every permission request and permission check is denied.
8. The session cancels every download in `will-download`, so a file reaches the disk only through the bridge's export, which checks the bytes and sits behind the parent gate.
9. `tools/checkDependencies.ts` fails when `package.json` or the lockfile contains a denied package. The deny list covers HTTP clients, analytics, crash reporting, and auto-update packages. It also fails when a production dependency has a license outside a permissive allow list.
10. Oxlint bans Node network modules (`http`, `https`, `net`, `tls`, `dgram`, `dns`, `http2`), Electron `net`, and global network constructors in `electron/main/`, and `tools/buildElectron.ts` fails the build if the bundled main entry requires any of them.

The end-to-end no-network test starts a local HTTP server on a free port. From the renderer it tries `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, an `<img>`, a `<link rel="dns-prefetch">`, a fetch from a Worker, a WebRTC peer connection, `window.open`, and a navigation. It asserts that each fails and that the server saw zero requests.

The page also cannot write a file or open a system dialog outside the bridge, and no file from the system reaches it. A link with a `download` attribute or a navigation to a downloadable response meets the sandbox and then the download cancel. Print, alert, and confirm meet the sandbox. The Chromium switch `--disable-blink-features=FileSystemAccessLocal,EyeDropperAPI` removes `showOpenFilePicker`, `showSaveFilePicker`, `showDirectoryPicker`, and the screen-wide `EyeDropper`. Device pickers meet the permission and device handlers, and `contentsGuard.ts` cancels a Bluetooth device request, which Electron would otherwise answer with the first device in range.

The system file chooser is stopped in three layers. `electron/main/fileChooserBlock.ts` is the boundary: every web contents gets an in-process DevTools session that intercepts and cancels each file chooser request, whatever opened it, including a file input inside a closed shadow root. The preload makes `showPicker()` refuse on a file input in the page's world, and stops a drag or paste that carries files at the window before any page listener hears it. A file paste becomes an empty paste, so the toy clipboard still pastes. `src/app/inputGuards.ts` cancels a click on a file input it can see through the composed path, and every native drag, which could drop a file on the desktop. `e2e/network/systemFiles.spec.ts` drives each with real input and calls every other page-reachable picker from a click. The no-network test offers every download a save path and checks that no file appears.

A second end-to-end test asserts hard rule 8: `process` and `require` are undefined in the page, `window.wkBridge` holds only the bridge functions, and the renderer process is sandboxed. On Linux the test reads the renderer's seccomp status from `/proc`.

`e2e/network/layers.spec.ts` observes each main-process layer on its own, so a layer cannot go missing behind the others. Playwright's keyboard skips `before-input-event`, so the shortcut test sends keys with `webContents.sendInputEvent`.

End-to-end tests run against the unpackaged build, so installer fuses never affect them. On GitHub's Ubuntu runner the workflow sets `kernel.apparmor_restrict_unprivileged_userns=0` so that Chromium's sandbox can start. Tests never pass `--no-sandbox`: `launchApp` sets Playwright's `chromiumSandbox`, because Playwright adds `--no-sandbox` on Linux otherwise, and the app refuses to start with a switch that turns its sandbox off (`electron/main/sandboxGuard.ts`).

### Window

- The window shows on its first paint, and on Linux also when its page has loaded, because a hidden window under Wayland never paints (`electron/main/mainWindow.ts`).
- Every screen lays out from 1024 by 640 CSS px. When a tiling compositor gives the window less, the main process zooms the page out until the layout is 1024 by 640 again, and the zoom guard keeps that factor (`electron/main/windowFit.ts`). Phones and tablets do the same through the viewport meta (`src/platform/viewportFit.ts`), from the same math in `src/core/platform/layoutFit.ts`, and set `--wk-target-floor` so controls stay 44 points.
- The [iPhone and iPad app](ios.md) bundles the same renderer. `npm run build:touch` only changes the output folder.
- On Linux the app runs as a native Wayland client when the session is Wayland, and its app id and X11 class are `wild-kids-computers`, from `desktopName` in `package.json`.

## Repository layout

```
electron/
  main/                 main process
  preload/              the bridge preload
src/
  core/                 no React, no Electron, no DOM globals at import time
    paint/              paint engine
    activityKit/        activity definition types, seeded random, difficulty model, scope
    curriculum/         shared Field Guide curriculum catalog, progress, and lab logic
    storage/            Zod schemas, migrations, load-or-default logic
    strings/            defineStrings, voice clip naming
    platform/           PlatformBridge contract types
  platform/             bridge implementations: electron (IPC), browser (browser storage), and iOS
  audio/                voice player, sound effects synth, volume and mute
  registry/             the import.meta.glob registries: activities, strings, paint tools, tips, effects
  app/                  router, layout, providers, home map, first launch, profiles, parent corner
  components/ui/        owned UI primitives
  activityShell/        React side of the activity kit: instruction player, feedback, exit, finish screen
  features/
    paint-studio/
    computer-skills/activities/<activity-id>/
    toy-desktop/        desktop simulator, toy apps, lessons/<activity-id>/
    early-learning/activities/<activity-id>/
    field-guide/        Field Guide screens, coloring pages, and interactive labs
    robot-painter/
  styles/               Tailwind entry, design tokens, band themes
assets/                 fonts, emoji, voice, art. Every file has a license entry.
e2e/                    Playwright tests. e2e/activities/<activity-id>.spec.ts, one per activity
tools/                  build, check, and generation scripts
docs/
```

Module files use camelCase. Component files use PascalCase and the `.tsx` extension. Feature and activity directories use kebab-case. An activity id is kebab-case and matches its directory name.

## Discovery instead of central lists

A central list file causes a merge conflict every time two people add an item. The app finds items by file convention with `import.meta.glob`.

`import.meta.glob` exists only in Vite and Vitest. These rules keep it contained:

- Only files in `src/registry/` call `import.meta.glob`. `src/core/` exports types and builders and never globs.
- Anything that needs a registry outside the app runs under Vitest, including the string, voice, and registry checks.
- `activity.ts`, `level.ts`, and `strings.ts` import no assets, no CSS, and no registry, so Playwright tests can import them directly.
- One route, `/activity/$activityId`, serves every activity. Adding an activity never touches the router.

### Routes

A feature adds screens in its own `routes.ts` or `routes.tsx`, which exports `routes`, an array of routes whose parent is `rootRoute`. `src/registry/routes.ts` finds every such file and `src/app/router.ts` adds them to the tree, so no feature edits the router. A test fails when two routes match the same path, and the error names both files.

```tsx
import { createRoute } from '@tanstack/react-router';
import { lazyScreen } from '../../app/lazyScreen.ts';
import { rootRoute, type FeatureRoutes } from '../../app/rootRoute.ts';

const PaintStudio = lazyScreen(() => import('./PaintStudio.tsx'));
export const routes: FeatureRoutes = [
  createRoute({ getParentRoute: () => rootRoute, path: '/paint', component: PaintStudio }),
];
```

Each route path lives in one owner file matching `src/**/paths.ts`. Everything else, end-to-end tests included, imports the constant. `tools/sourceRules.test.ts` discovers those owners and fails on any route literal outside them.

Load each screen with `lazyScreen` from `src/app/lazyScreen.ts`, because the registry imports every routes file at start. Its load has a deadline, and a screen that fails to load or throws shows the router's calm try-again screen, `ScreenNotOpened`. A lint rule bans the bare `lazyRouteComponent` and React's `lazy` elsewhere; the activity shell's own loader in `ActivityRun.tsx` is the one exception. The router keeps hash history. TanStack Router cannot type a tree it finds by file convention, so the router is not registered for path types: a screen parses its own search parameters, as `parseGallerySearch` does, and links take plain strings.

| Item                | Convention                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| Route               | `src/**/routes.ts` or `src/**/routes.tsx`, named export `routes`                                         |
| Activity definition | `src/features/**/activity.ts`, default export from `defineActivity`                                      |
| Strings             | `src/**/strings.ts` and the shared sets in `src/core/strings/shared/*.ts`, named export `strings`        |
| Paint tool          | `src/core/paint/tools/<toolId>/index.ts`                                                                 |
| Brush tip           | `src/core/paint/tips/<tipId>.ts`                                                                         |
| Paint effect        | `src/core/paint/effects/<effectId>/index.ts`                                                             |
| Stamp category      | `src/features/paint-studio/stamps/<categoryId>.ts`                                                       |
| Coloring page       | `assets/coloring/src/<page-id>.svg` plus its entry `src/features/paint-studio/coloringPages/<pageId>.ts` |
| Robot puzzle        | `src/features/robot-painter/puzzles/<tier>/<puzzleId>.ts`                                                |
| Together line       | `src/features/<area>/together/strings.ts`, one entry per activity id of the area                         |

Each item carries an explicit `order` number where display order matters. A test fails on a duplicate id.

Do not add a hand-maintained array of activities, tools, effects, or strings.

## Strings and voice

Every user-facing string lives in a `strings.ts` file next to the code that uses it.

```ts
export const strings = defineStrings('pop-the-seed-pods', {
  title: { text: 'Pop the seed pods' },
  goal: { text: 'Click a large target that stays still.', silent: 'parent' },
  instruction: { text: 'Click a seed pod to pop it.' },
});
```

- `defineStrings` returns typed handles. Code calls `t(strings.instruction)` and `speak(strings.instruction)`. A missing key is a compile error.
- A namespace is unique across the app. A test fails on a duplicate namespace.
- A string is spoken by default and needs a voice clip. A string that is never spoken says why: `silent: 'parent'` for parent corner text, or `silent: 'decorative'` for text that only an older child reads and that repeats something already spoken. The first-launch flow is spoken.
- A string can carry a `speech` field when the clip must say something other than the shown text. Letter sounds need it, because a speech model reads the letter "b" as its name.
- Strings have no interpolation. Compose a sentence from clips with `speakSequence([strings.find, letters.b])`. Shared clip sets for letters, numbers, colors, and shapes live in `src/core/strings/shared/` so every activity says them the same way.
- The example above omits `spoken` because it is the default.

### Voice clips

- Clips live in `assets/voice/en/`. The file name is a hash of the voice profile and the speech text: `voiceClipName(speech)` in `src/core/strings/voice.ts`. The generator and the runtime share that one function.
- The hash is a synchronous pure TypeScript hash of at least 64 bits. The text is normalized first: Unicode NFC, collapsed whitespace, straight quotes.
- Because the name comes from the text, a changed string has no clip until someone generates it. Two strings with the same speech share one clip.
- `npm run voice:generate` creates missing clips with Kokoro-82M and encodes them as mono Opus in an Ogg container. The generator lives in `tools/voice/` with its own `package.json`, so its dependencies stay out of the app. It reads the list of spoken strings from a file that a Vitest task writes. It writes a clip only after a speech recognizer hears all of its words.
- `tools/voiceClipsPlugin.ts` copies the clips into a build under their own names and lists the start of each name. `src/registry/voiceClips.ts` makes a clip's URL from its name, so the first script holds no URL table. Clips stay files, because the content security policy blocks fetching a `data:` URL.
- `npm run check:voice` fails when a spoken string has no clip in English or Spanish. It also fails when a clip matches no string, and on a hash collision between two different texts.
- The voice profile records the model, voice, and speed. Changing it renames every clip, which forces regeneration.
- During parallel work, feature branches do not generate clips. The coordinator generates clips on the integration branch after each merge. `check:voice` gates the integration branch and CI, not a feature branch. A missing clip at runtime plays nothing and still records the string in the test log.

## Assets and licenses

- Each directory under `assets/` has a `LICENSES.json` file. An entry has `files` (an exact name or a list of names within that directory), `source`, `author`, and `license`. A wildcard would license a file nobody looked at, so only the generated folders in `GENERATED_GLOBS` (`tools/licenseManifest.ts`) may use one.
- `npm run check:licenses` walks every file under `assets/`. It fails when a file matches no entry, when an entry matches no file, or when a license is outside the allowed set: MIT, Apache-2.0, CC0-1.0, CC-BY-4.0, OFL-1.1.
- The production build runs this check first.
- Fluent Emoji files live in `assets/emoji/`. Import them with `tools/importEmoji.ts`, which copies from a local clone of the upstream repository and keeps the upstream MIT notice in `assets/emoji/LICENSE`.
- Sound effects are synthesized at runtime with the Web Audio API in `src/audio/sfx/`. They are original work and add no files.
- Original art is SVG, authored in this repository, and licensed MIT.
- The app ships third-party notices. `tools/notices.ts` collects the license text of every production dependency and of Electron, every `LICENSES.json` entry with its license text, and the project's own license into one plain text file. A license text file in an asset folder covers that folder and the folders below it, so `assets/voice/NOTICE.txt` carries the Kokoro-82M attribution for the clips in `assets/voice/en/`. The renderer build writes the file as `third-party-notices.txt`, the parent corner shows it, and electron-builder puts a copy beside the program files. `npm run check:notices` fails when a shipped package or an asset entry by someone else has no license text, and `npm run check:packaged-notices` checks a packaged app for both copies.
- A build check fails when a non-code file in the renderer output did not come from `assets/`. The generated notices file is the one exception. `npm run build` runs it as `check:build-assets` after the renderer build. It matches files by content, because Vite renames them. The same check holds both renderer builds to a startup budget: the script files and bytes the home screen loads, and the files the first area screen adds.

## Platform bridge

`src/core/platform/bridge.ts` defines `PlatformBridge`. The renderer never imports Electron. It calls `getBridge()`, which returns the Electron implementation when `window.wkBridge` exists, the iOS one when the app's `wkHost` message handler exists, and the browser one otherwise. The iOS bridge is the browser bridge plus the native share sheet, printing, and backup files.

The contract covers:

- **Documents.** Read, write, set aside, and read the last good copy of a named JSON document, name a profile's activities with saved state, and remove everything of one profile. Names come from a fixed set of patterns in `src/core/platform/names.ts`, such as `profiles` and `profile/<id>/progress`.
- **Pictures.** Save a PNG with its thumbnail, list, name the profiles that have them, read, copy, move to trash, restore, and purge, per profile. Purge works only on a trashed picture and moves it to recently deleted. No call destroys a picture: `src/core/platform/retention.ts` alone decides that, after 30 days or past 100 MiB per profile, and removing the profile.
- **Window.** Fullscreen, kiosk lock, close request, and quit. Every close attempt calls the renderer's `onCloseRequest` listener with `{ kioskLock }`. The renderer calls `acknowledgeCloseRequest()` at once and `quit()` when it is done: under kiosk lock after the parent gate passes, and without it right after saving. Without an answer within 3 seconds, the main process destroys the window, because a hung page never finishes its unload handlers. Before it calls `quit()`, the renderer's quit flow (`src/app/kiosk/closeRequest.ts`) finishes the work screens hold in its registry, such as an unsaved picture, and the session's queued writes. The browser build cannot hold a close request, so there the page holds the close back with `beforeunload` while anything is unsaved, saves it, and leaves closing to the person. Work that has not finished after 5 seconds no longer holds the app open.
- **Kiosk lock and endings.** Windows and Linux use kiosk mode. macOS uses fullscreen, returned to when left, because kiosk mode there disables Force Quit, the Apple menu, and app switching. A system shutdown or session end sends the close request with `kioskLock: false`, holds the system, and closes after 2 seconds. A crashed or unloadable page is loaded once more in the same window, and a second failure within a minute shows a native message and closes. A page unresponsive for 10 seconds gets a native question to wait or close (`electron/main/pageRecovery.ts`).
- **Export, backup, and print.** Save a PNG to a place the adult chooses, save many at once to one folder, save and open a backup file, and print a PNG. The browser build downloads one ZIP for many pictures and opens a backup through a file input, so `backup.open` is called straight from a click. In Electron, printing serves the page and PNG from memory on a one-time `app://bundle/__print/<token>/` route under a script-blocking `default-src 'none'` CSP in a hidden sandboxed window.
- **Support log.** `support.details()` returns a capped local log an adult can copy: app version, system, fixed event names, and error codes (`src/core/platform/supportLog.ts`). It copies no error message, so no name or picture can reach it. The desktop app keeps it in `<userData>/support.log`, the browser build in `localStorage`. Nothing sends it anywhere.
- **Info.** Operating system family, app version, whether the app runs in Electron, and the device's traits from `src/core/platform/device.ts`: host, desktop, tablet, or phone, hardware keyboard, precise pointer, kiosk lock, fullscreen, and quit. A screen asks `usePlatform()` before showing a control only some devices honor. With `WKC_TEST=1` it also returns the `test` object that `launchApp` passed in `WKC_TEST_INFO`.

Errors reject with a `BridgeError` whose `code` is `invalid-argument`, `too-large`, `not-found`, `forbidden`, `storage-full`, or `io`. Over IPC the main process answers with a result envelope, because Electron flattens a thrown error into a string.

Rules:

- The main process validates every IPC argument with Zod and rejects calls from any frame that is not the app's own page.
- The main process writes files atomically: write a temporary file, flush it, then rename. Writes to one file run in call order.
- A picture and its thumbnail commit as a pair. Both are staged complete and flushed, then the picture's rename commits the save and the thumbnail's rename follows. Before any picture call, the store finishes a commit that stopped after the picture's rename and discards one that stopped before it, so a listing never pairs a picture with another save's thumbnail.
- The main process follows no link under the data directory. A path with a symbolic link or junction anywhere below `<userData>/data/` is refused with `forbidden`. A linked picture file is left out of listings and backups and left in place, without stopping the profile's other pictures. Reads stop at the size cap of their kind.
- The Electron build keeps data under `<userData>/data/`: `app.json`, `profiles.json`, and `profile/<id>/` with `settings.json`, `progress.json`, `play.json`, `activity/<activity-id>.json`, and `pictures/` with `trash/` and `deleted/` folders. The browser build keeps the same names in IndexedDB (v2, storing picture metadata in `pictureMeta` separately from PNG bytes in `pictureBlobs` so gallery listings do not deserialize full images).
- In a test run the page exposes the bridge it uses as `window.wkcTest.bridge`. The Electron app does this only with `WKC_TEST=1`. The browser build does it with a `wkc-test` query parameter, which grants nothing the page could not already do.
- The bridge moves bytes and text. Schema validation of documents happens in `src/core/storage/`, so both implementations share it.
- One contract test suite, `e2e/bridge/contract.ts`, runs against the Electron app from `e2e/bridge/electron.spec.ts` and against the browser build from `e2e/browser/bridge.spec.ts`.

## Storage

- `src/core/storage/` holds one Zod schema per document, each with a `version` field and a migration chain.
- `loadDocument` reads the text, parses it, migrates it, and validates it. On any failure it asks the bridge to set the file aside, under a `.corrupt-<timestamp>` name, or `.newer-v<n>-<timestamp>` when a newer app wrote it, which a later read by a version that knows it puts back. It never throws on bad saved data.
- Every write also keeps a `.last-good` copy. A bad or missing document comes back from it with status `restored`, and the session saves it again; defaults stand in only when there is no usable copy. `app.json` is not restored when missing, because deleting it is how a forgotten PIN is removed. A damaged profile list keeps every good entry and takes bad ones from the copy. `findOrphanedFolders` in `src/core/storage/adoption.ts` names picture folders no profile lists, for an adult to adopt. A read the platform could not perform, a bad document it could not set aside, or a copy it could not read returns status `unreadable`. The session never saves over an unreadable document.
- `migrations[n]` turns version n into n + 1, and the chain sets `version` after each step. `src/core/storage/document.test.ts` proves the chain with a test-only document that migrates from version 0 to 2.
- Lists that grow with use, such as recent rounds and practice days, are trimmed by the schema instead of rejected, so a busy year never resets progress.
- Each guard has a test that feeds it the bad input: invalid JSON, a wrong type, a missing field, an unknown version, an oversized document.
- `src/core/storage/fixtures/` holds saved data for every release. A test opens each with the current code, and the release tag check fails until the new version has its own.
- Pictures are PNG files, and the gallery lists the files.
- **Saved works** (`src/core/platform/names.ts`, `src/core/storage/works.ts`) store multi-file projects per profile under `profile/<id>/works/<kind>/<saved|trash|deleted>/<work-id>/` on desktop and in IndexedDB v3 (`workMeta`, `workBlobs`) on browser and iOS. On desktop each work keeps immutable `v-<id>/` version folders (`data.json`, `thumb.png`, `assets/*.png`) switched by one atomic `current` pointer file, so writes and copies never expose partial state and removed assets disappear with the old version. `resolveWorkAssets` derives each save's exact final asset set from the manifest inside its transaction (new bytes win over stored, unreferenced new bytes or missing assets refuse the save, and unreferenced stored assets are dropped); `validateWork` enforces schema validity, unique frame/page/sticker ids, limits, and exact asset-set equality on copy and across backup export, inspection, and restore. `works.list` returns `{ items, unreadable }` so backups count every omitted work. Kinds are `movie`, `book`, and `sticker-scene`. To add a new kind, add it to `WORK_KINDS`, add its schema case to `parseWorkData` and `referencedWorkAssets` in `src/core/storage/works.ts`, and add its parent-corner label `work-<kind>`. Copy, trash, restore, backup v2, and the shared 30-day / 100 MiB recently-deleted cap with pictures (ordered by a shared deletion sequence) all follow automatically. One damaged work folder is isolated and never blocks pictures or triggers cap pruning. All three editors share `WorkDraftController` and `useWorkDraft` in `src/features/paint-studio/works/` for draft states, ids, revision-based saving, pending-deletion exit, and flushing before leaving, copying, or trashing; `useAssetUrls` reuses object URLs for unchanged assets.
- `src/core/storage/backup.ts` puts a whole family in one file: a ZIP with a versioned manifest, each child's settings, progress, activity state, pictures, and saved works with their dates. `src/core/storage/pngCheck.ts` asynchronously streams non-empty `IDAT` payloads through `DecompressionStream('deflate')` to verify chunk order, critical-chunk rules, CRCs, limits, filter bytes, and trailing-data absence without buffering the full image. Version 1 backups still restore with no works. `createBackup` and `restoreBackup` work through the bridge, so both builds share them. The caller flushes the session before backing up. Restore checks the whole file first, adds children the device does not have, and never overwrites one. The PIN, kiosk setting, trash, and recently deleted items stay behind.

Documents:

| Document                              | Contents                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `app`                                 | Schema version, first-launch state, kiosk lock, parent PIN hash and salt, last active profile                                  |
| `profiles`                            | List of profiles: id, avatar, color, band, optional name                                                                       |
| `profile/<id>/settings`               | Voice volume, effects volume, mute, text size, letter spacing, reduced motion, session length, captions, export and print gate |
| `profile/<id>/progress`               | Per activity: difficulty, level proved, recent outcomes, missed questions, days practiced                                      |
| `profile/<id>/play`                   | Today's active play and granted time, for the session length                                                                   |
| `profile/<id>/activity/<activity-id>` | State that one activity owns, such as the furthest typing lesson. The activity definition supplies the schema and defaults.    |

Screens read and write these documents through the session in `src/app/session/`, never through the bridge. Its [README](../src/app/session/README.md) lists the hooks and what they guarantee: writes to one document land in order, a read never brings back an older value, and a failed write becomes a state a screen can show.

An activity never edits a shared schema to save its own state. It declares `state: { schema, defaults }` in its definition and reads and writes through `kit.state`.

## Activity kit

[adding-an-activity.md](adding-an-activity.md) is the how-to with copyable skeletons. This section is the contract.

### Definition

Each activity has one directory:

```
src/features/<area>/activities/<activity-id>/
  activity.ts          the definition, default export
  level.ts             generateLevel, a pure function
  level.test.ts
  strings.ts
  <Name>Activity.tsx   the component, default export
e2e/activities/<activity-id>.spec.ts
```

`defineActivity` takes:

| Field              | Meaning                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `id`               | Kebab-case, unique                                                                                                                 |
| `area`             | `computer-skills`, `toy-desktop`, `early-learning`, `robot-painter`, or `life-prep` (`AREA_MIN_BAND`: `band-13-17`)                |
| `order`            | Position within the area                                                                                                           |
| `bands`            | Bands served, youngest first (teens inherit 9-12 via `servesBand`)                                                                 |
| `restrictedTo`     | Optional youngest band allowed; all `bands` must be at least this band                                                             |
| `goal`             | Learning goal string handle for parents                                                                                            |
| `title`, `icon`    | Spoken title handle, and `{ emoji }` or `{ art }` (under `assets/art/activities/`, no `.svg`)                                      |
| `finishLine`       | Optional spoken finish line (overrides area `finish/strings.ts`)                                                                   |
| `togetherLine`     | Optional spoken "try together" line (overrides area `together/strings.ts`)                                                         |
| `follows`          | Optional prerequisite ids (existence, acyclic, within one band)                                                                    |
| `kind`             | `rounds`, `sequence`, or `free`                                                                                                    |
| `inputs`           | `pointer-move`, `click`, `drag`, `double-click`, `right-click`, `scroll`, `zoom`, `keyboard`, `text-entry`                         |
| `difficulty`       | `rounds`: per-band `min`/`max` on 1 to 20, plus optional `past` on oldest band                                                     |
| `scales`           | `rounds`: `'continuous'` (default) or `'per-band'`                                                                                 |
| `roundsPerSession` | `rounds`: rounds before finish screen                                                                                              |
| `generateLevel`    | Pure `(seed, difficulty, contentBand, lookBand) => Level` (`stepIndex` for `sequence`; `(seed, contentBand, lookBand)` for `free`) |
| `steps`            | For `sequence`: the ordered, authored steps, each with an id                                                                       |
| `stepsDirectory`   | For `sequence`: where the step modules live, relative to the activity's directory, or `null` for inline steps                      |
| `state`            | Optional `{ schema, defaults }` for state the activity saves per profile                                                           |
| `instruction`      | The main instruction, a spoken string handle. Said when a round starts.                                                            |
| `load`             | `() => import('./<Name>Activity')`                                                                                                 |

`activity.ts` and `level.ts` import no React. `defineActivity` (`src/core/activityKit/defineActivity.ts`) validates at import; `src/registry/activities.ts` and `activityArt.ts` discover definitions and art. `LookBand` (the child's targets, text, speech, hints, scale) and `ContentBand` (level selection) are distinct branded types in `src/core/bands.ts`. Components receive `ActivityProps<Level>` (`level`, `band: LookBand`, optional `contentBand`, `kit`) and report `kit.roundComplete()` (optionally `{ mistakes, hintsUsed }`). Randomness lives only in `level.ts`; lint bans `Math.random` in `src/features/` and `src/core/`.

### Activity kinds

| Kind       | Shape                                                                                                                                                                                           | Examples                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `rounds`   | The kit generates a level from a seed and a difficulty, the child plays it, and the difficulty model adjusts. A finish screen follows `roundsPerSession` rounds.                                | Most activities                                           |
| `sequence` | An ordered list of authored steps. The kit saves the furthest step and lets the child pick any step up to it. `kit.stepSolved()` opens the next step before the step ends. No difficulty model. | Typing course, shortcut workshop, each robot painter tier |
| `free`     | Open play with no rounds and no finish screen.                                                                                                                                                  | Robot free mode, toy desktop free play                    |

Robot painter has one `sequence` activity per tier and one `free` activity. Each puzzle is a step, with a unit test that its reference solution solves it. Each toy desktop lesson is its own activity.

The seed for a round comes from `roundSeed(sessionSeed, roundIndex)` in core. Tests use the same function.

### What the kit supplies

- **Instruction player.** Speaks the main instruction when a round starts and shows a replay control that is always visible. Bands above `band-3-5` also show the text. An activity whose instruction changes within a round calls `kit.setInstruction(handleOrSequence)` directly in its mount effect or handler, and the shell preserves it without overwriting it with the default instruction. Pass `{ shown }` when the instruction line must show less than the voice says, such as a sound the child is asked to match to its letter. The `kit` handle stays referentially stable across `state`, `reducedMotion`, and `pictures` updates during a round so active checkpoint holds and effects are never disrupted.
- **Speech.** `kit.speak(handle)` and `kit.speakSequence([...])` play clips through the scope, so leaving cancels them. Hover and focus names use `kit.speakLabel`, which never cuts off an instruction or feedback. `kit.hint(say?)` counts a hint. `kit.play(name)` and `kit.startSound(name)` play effects. With the child's captions on, `src/app/captions/` shows the words of what is spoken, so screens size themselves with `--wk-screen-height`, never `100dvh`.
- **Focus.** A screen's level 1 heading is `ScreenHeading`, which takes focus on arrival. Going back to an area focuses the tile the child came from.
- **Feedback.** `kit.feedback.correct({ at, say, silent })` gives a soft chime and a check mark. `kit.feedback.wrong(...)` gives a low nudge and an open ring in a quiet color, and counts a mistake. No character shows disappointment. A wrong action never ends the round.
- **Difficulty adjustment.** `src/core/activityKit/difficulty.ts` is a pure model. It raises the level by one after two clean rounds in a row at the current level, and lowers it by one right after a round with three or more mistakes and hints together, within the range for the band. A round with two answers needs four clean rounds to raise, and lowers on a second unclean round among the last three. Each saved round records the level it was played at and, for a pick-one round, how many answers it offered. A test's difficulty is clamped into the band's range.
- **Growing.** `reach.ts` widens the range by at most one band, or to `past`, once a child is secure at its top. Each finished round saves the highest level proved as `secured`. `somethingNew.ts` offers a game whose `follows` are secure.
- **What is open.** `visibility.ts` is the one gate, in this order: age restriction, hidden by a parent, band, shown by a parent, found by the child. Use `resolvedVisibilityFor` and `isActivityVisible`, and `isPaintStudioOpen` before a button that leads to the studio. The Field Guide's gate is `src/core/curriculum/access.ts`.
- **Questions and review.** The shell draws a round again when its `questionKey` matches the last one. With `review: true`, `src/core/activityKit/review.ts` saves missed keys and the shell brings one back a few rounds later and in the next visit. `joinSpoken` in `src/core/strings` writes joined instruction clips as sentences.
- **Pick-one rounds.** `useChoiceRound` and `ChoiceRow` in `src/features/early-learning/choice/` hold the tries, the hint, and the spoken explanation for every choice activity.
- **Exit control.** A fixed place on every activity screen. It returns to the area screen. Replay, mute, and the ways out are named once, in `src/core/strings/shared/controls.ts`, and the catalog check rejects a second name.
- **Finish screen.** After `roundsPerSession` rounds the child sees a calm screen with two equal choices: play again, or go back. It shows no score, star, or count.
- **Scope.** `kit.scope` owns every timer, animation frame, listener, and sound the activity starts. Leaving the activity cancels all of them. Activities call `scope.setTimeout`, `scope.setInterval`, `scope.requestFrame`, and `scope.listen`. They never call the global timer functions. A lint rule bans the global timer functions under `src/features/`.
- **Clock.** `kit.clock` gives wall time and monotonic time. Tests pin it.
- **Random.** `createRandom(seed)` gives a seeded generator. Level generators receive a seed, never a generator shared across rounds.
- **Drag with click alternative.** `useCarry` implements one interaction for moving things. The child can press, drag, and release, or click to pick up and click to place. It supports drop targets, free positions such as a window on the toy desktop, and movement limited to an axis and a range such as a slider or a resize handle. A carried item also moves with the arrow keys and drops with Enter. Every drag in the app uses it. A carried item either lands on a place that is still on screen and still takes it, or goes back: a cancelled pointer, the window losing focus, a release outside the window, or the item or its target leaving the screen puts it back. During a drag only the pointer that pressed moves and drops the item. A lint rule bans `draggable`, `onDrag*` handlers, and `setPointerCapture` outside the kit and the paint studio.
- **Finger, mouse, and keyboard in computer skills.** `computer-skills/shared/` holds the parts: `ActivityKeyboard` (real keys plus the screen keyboard), `useInputKind` (finger or not), `useDeviceInstruction` (words that name the gesture), and `TapButton` (a wobbly tap still counts).
- **Drag exemptions.** Native form controls and text selection are exempt, because the platform already gives them a keyboard alternative. The exemption list lives next to the lint rule.
- **Pictures.** `kit.pictures` lists the profile's gallery pictures for activities that use them, such as the jigsaw. Activities do not call the bridge.
- **Session length.** The kit checks the session limit between rounds, after a 1.2 second pause and the end of the speech in progress, and when it is reached routes to `CLOSING_PATH` (`/closing`) from `src/app/paths.ts`. A `free` activity has no rounds, so it calls `kit.checkpoint()` at calm moments, and the shell also checks after `IDLE_CHECK_MS` with no input, so a forgotten checkpoint still ends the session. `kit.holdCheckpoint()` keeps both checks off while something the child started is still going, such as a robot run; `useCarry` holds it while an item is carried. When the limit is reached the stage rests as it does between rounds, then the closing screen comes. `src/activityShell/paths.ts` exports `AREA_PATH(areaId)` and `ACTIVITY_PATH(id)`.
- **Area screen.** `/area/$areaId` shows the open activities of an area as picture tiles that speak their titles on hover and focus. It is the only step between the home map and an activity. The grid never scrolls: `PagedGrid` divides the tiles into pages that fit, and step pickers use it too. A row above it holds up to three activities the child played lately, read from progress.

### Hard rule checks

| Rule                                           | Check                                                                                                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One goal, bands, spoken strings                | Registry test over every definition                                                                                                                                           |
| An end-to-end test per activity                | Registry test checks that `e2e/activities/<id>.spec.ts` exists                                                                                                                |
| Click before drag                              | Registry checks for a `useCarry` call in the component or its imports and a runnable Playwright test tagged `@click-to-place` with an assertion                               |
| Double-click and right-click only where taught | A test scans `src/` for double-click and context-menu handlers outside an allow list                                                                                          |
| No manipulative design                         | A test scans every string for reward, pressure, winning, losing, and scolding words, with an allow list                                                                       |
| Spoken instructions                            | `check:voice`                                                                                                                                                                 |
| Timers cancelled on exit                       | The lint rule above, plus a kit test that the scope cancels everything                                                                                                        |
| Levels are pure                                | Registry test: `generateLevel` gives the same level twice for the same arguments, at each band's lowest and highest difficulty                                                |
| Playwright can import an activity              | Registry test: `activity.ts`, `level.ts`, and `strings.ts` import no registry, asset, CSS, React, or `.tsx` file                                                              |
| No forgotten sequence step                     | Registry test: the files in `stepsDirectory` equal the ids in `steps`                                                                                                         |
| Native drag only in the kit                    | Oxlint rule `wkc/no-native-drag`, with its exemption list `NATIVE_DRAG_EXEMPT` in `tools/oxlintPlugin.ts`                                                                     |
| Original work only                             | A test scans strings and file names for the names of the two reference apps, their mascot, and "magic", Tux Paint's name for its effects. This catches only the obvious case. |

### End-to-end tests

- Tests run against the built Electron app with Playwright under a virtual display.
- `e2e/support/` has `launchApp({ band, seed, difficulty, activity })`. It creates a temporary user data directory with a ready profile. `openActivity(...)` in `e2e/support/activity.ts` launches it at 1280 by 800 and opens `/activity/<id>`. `forEachBand(bands, body)` repeats tests per band.
- A fixed seed and difficulty make levels repeatable. A test imports the activity's `generateLevel` and `roundSeed` and computes the answer. It does not read the answer out of the page.
- `e2e/support/` has `expectInstructionSpoken(page, handle)`, which presses the replay control and asserts that the clip for that string played.
- The clock is real by default. A test that needs to control time passes `pinClockAt` and steps with `kitTime(page).advance(ms)` or `.stepFrames(n)`, through `window.wkcKitTime`. Every scope runs on one switchable scheduler, `kitScheduler` in `src/activityShell/kitTime.ts`.
- A keyboard-only test walks the shell screens: first launch, profile choice, home map, an area screen, and the parent corner.
- Each activity test completes one round with real input events and asserts something the child would notice, such as the finish screen or a counted object on screen.
- Each test calls `expectAccessible(page)`, which runs axe with WCAG 2.2 AA tags.
- Each test saves a screenshot per band it serves to `reports/screens/<band>/<activity-id>.png` for review, with `saveBandScreenshot(page, band, id, variant?)`. Shell and studio tests use `saveScreen` from `e2e/support/screens.ts`. Playwright empties `test-results/` on every run, so screenshots never go there.
- The app exposes test hooks only when `WKC_TEST=1` and it runs unpackaged: a log of voice clips and sounds played, and the pinned clock. The packaged app ignores `WKC_TEST` and its test user data directory, and removes the `--remote-debugging-*` switches before Chromium reads them (`electron/main/testMode.ts`). A probe of an `electron-builder --dir` build kept the debugging port closed and the test directory empty.

Build activities from DOM and SVG elements with real buttons and labels. Use `<canvas>` only where the content is a picture, such as the paint studio and the robot's drawing.

## Paint engine

`src/core/paint/` is a software rasterizer over typed arrays. It does not use the Canvas 2D API, the DOM, or any font or image decoder from the platform. The same bytes come out on every machine, so tests compare images exactly.

- **Document.** A fixed 1600 by 1000 RGBA paint layer, plus an optional line-art mask for coloring pages. The mask is a separate static layer that sits above the paint and bounds the fill tool.
- **Math.** `src/core/paint/math.ts` holds the engine's own sine, cosine, arctangent, power, and similar functions, built only from addition, subtraction, multiplication, division, and `Math.sqrt`, which IEEE 754 rounds exactly. A lint rule bans `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan`, `Math.atan2`, `Math.pow`, `**`, `Math.exp`, `Math.log`, and `Math.hypot` under `src/core/paint/`, because their last bit can differ between builds of V8.
- **Tools.** Each tool is a module with one interface: begin, move, end, cancel. A tool returns the rectangle it changed.
- **Brush tips.** A tip is a small module that produces dabs. Rainbow and pattern tips are tips, not tools.
- **Effects.** Each effect is a module with one interface and a group: `distort`, `color`, `paint-on`, or `whole-picture`. A paint-on effect behaves like a brush. A whole-picture effect is a pure function from source pixels to result pixels with a fixed cost per pixel, such as a precomputed sample map or a separable kernel.
- **Stamps and line art.** The engine receives decoded RGBA bitmaps. The renderer decodes SVG and PNG. Tests load PNG fixtures.
- **Text.** The text tool fills glyph outlines with the engine's own path filler. A build tool reads the font with a parser that only `tools/` uses and writes `assets/paint-fonts/<face>.glyphs.json`. The app ships the glyph table and no font parser.
- **Random effects.** Effects that scatter things take a seed.
- **Undo.** The canvas is divided into 64 px tiles. An operation copies a tile the first time it touches it, so a stroke stores only the tiles it changed. Undo swaps the saved tiles with the current pixels, so a step holds one copy. A step that replaces the document, such as "Start over" or opening a coloring page, also saves the mask. The cap is set in bytes, and a test proves that 30 full-canvas steps fit under it.
- **Input.** The studio reads `getCoalescedEvents()` and feeds every point to the tool. Once per animation frame it calls `putImageData` with the document-sized `ImageData` and the changed rectangle, so no pixels are copied to build a frame.
- **Worker.** The studio runs whole-picture effects and the autosave PNG encoding in a Web Worker so the screen never freezes and a fill never waits for a save. The engine itself stays synchronous, and tests call it directly.
- **Sticky pen.** A click without movement puts the pen down, and the next click lifts it. Press, drag, and release also works. This is the click alternative to drag for every paint tool.

A registry test fails when a tool, tip, or effect has no golden image test. [src/core/paint/README.md](../src/core/paint/README.md) explains the API and how to add a tool, tip, or effect.

### Image comparison method

Paint tests run in Node with Vitest. Each test builds a document, runs a scripted tool or effect, and compares the result with a golden PNG in `src/core/paint/__goldens__/`. The comparison is exact, byte for byte, after decoding. No browser, GPU, or system font takes part, and the engine's math uses only exactly rounded operations, so the developer machine and CI produce the same pixels. The paint suite fails when the running Node version differs from `.node-version`. `npm run paint:goldens` rewrites goldens. Review every changed golden image before committing it.

### Coloring pages

A coloring page is an original SVG line drawing in `assets/coloring/src/<page-id>.svg`: 1600 by 1000, round black lines, no fill, no text. `npm run coloring:render` draws each changed source with Playwright's Chromium and writes the mask `assets/coloring/<page-id>.png`, a four-bit palette PNG of black lines on a transparent page. The app decodes the mask at runtime and hands it to the engine as `doc.mask`, so the lines are the same pixels on every machine, and Node tests load the same file. Each mask stores the SHA-256 of its source in a `tEXt` chunk, so a test fails when a source changes without a new mask.

Each page has an entry, `src/features/paint-studio/coloringPages/<pageId>.ts`, from `defineColoringPage`: id, order, spoken title, bands youngest first, the mask and thumbnail URLs, a background point, and one point inside each region a child would color. `npm run coloring:regions -- <page-id>` prints the regions of a rendered mask, ready to paste.

`src/features/paint-studio/testing/coloringPageTests.ts` is the proof that the fill respects the lines, run by one `coloringPagesBand*.test.ts` file per band. For every page it fills from every point with the real fill tool and fails when the paint reaches the page edge, reaches another point, or covers more than its region. It also fails when a visible region has no point, when a source breaks the line rules for its youngest band, or when a page breaks its band's region count or smallest region size. Those rules are in `tools/coloringPages.ts`.

## Design tokens

- `src/styles/tokens.css` holds every size, color, radius, and duration as a CSS custom property.
- The smallest target size per band is one token, `--wk-target-min`. The band theme sets it to 72, 56, or 44 CSS px. Components use the token and never a literal size.
- Band themes set `data-band` to `visualBand(band)` (`band-3-5`, `band-6-8`, or `band-9-12`) and `data-age-band` to the real band. Reduced motion uses `data-motion`; text size and letter spacing are parent-controlled tokens.
- Color is never the only signal. Pair it with shape, icon, or text.

## Quality gates

| Command                 | What it runs                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run lint`          | Oxlint with type-aware rules                                                                                 |
| `npm run format:check`  | Oxfmt over TypeScript, JavaScript, CSS, JSON, Markdown, and YAML                                             |
| `npm run typecheck`     | The type checker over `src`, `electron`, `e2e`, and `tools`                                                  |
| `npm test`              | Vitest unit tests, including paint goldens and the registry test                                             |
| `npm run test:coverage` | The same tests with coverage                                                                                 |
| `npm run test:tz`       | The unit tests again under a timezone east of UTC                                                            |
| `npm run check`         | Licenses, voice, dependencies, strings, and third-party notices checks                                       |
| `npm run e2e`           | Playwright against Electron                                                                                  |
| `npm run e2e:browser`   | Build the desktop and touch renderers and run the Chromium project                                           |
| `npm run mutation`      | Stryker on the [mutation scopes](../tools/mutationScopes.ts). CI runs them weekly.                           |
| `npm run perf`          | Performance measurements, including the time of each whole-picture effect. Prints numbers and does not gate. |
| `npm run dist`          | Unsigned installers for the current operating system: on Linux the Arch package, deb, rpm, tarball, AppImage |

CI builds the app once. Eight Electron shards, the Chromium and WebKit jobs, and an unsigned iOS simulator build download that one build. A test that passes only on retry is listed in the job summary and keeps its trace. Branch protection needs one required check, `CI passed`, which waits for every other job.
