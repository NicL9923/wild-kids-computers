# Wild Kids on iPhone and iPad

The SwiftUI app runs the whole desktop app, from the same renderer, in one WKWebView. It requires iOS or iPadOS 18.4 or later for [Ogg Opus audio in WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/). There are no native package dependencies.

## Build

Use the Node version in `.node-version`. From the repository root, run the following on a fresh checkout.

```sh
npm ci
node node_modules/electron/install.js
npm run build:touch
```

Rebuild after changing the web app, clips, or assets. Open `ios/WildKids.xcodeproj` and run the shared `WildKids` scheme. The project bundles `dist/touch` as a folder. Keep generated files out of Git.

For an unsigned simulator build on a Mac with Xcode:

```sh
xcodebuild build -project ios/WildKids.xcodeproj -scheme WildKids \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "${TMPDIR}/WildKidsDerivedData" CODE_SIGNING_ALLOWED=NO
```

On LaptopServer, run from the checkout under `/home/nic`. The last line compares the bundled resources with the Vite output.

```sh
eval "$(x86sim dev env)"
derived="$HOME/scratch/WildKids-$(basename "$PWD")"
~/.agents/tools/linux-heavy-lock.sh x86sim tool xcodebuild build \
  -project "$PWD/ios/WildKids.xcodeproj" -scheme WildKids \
  -configuration Debug -destination 'platform=iOS Simulator,name=iphone18pro' \
  -derivedDataPath "$derived" CODE_SIGNING_ALLOWED=NO
diff -qr dist/touch "$derived/Build/Products/Debug-iphonesimulator/WildKids.app/touch"
```

The version comes from `package.json`: `npm version` rewrites [`ios/Version.xcconfig`](../ios/Version.xcconfig), and `npm run check` fails when they differ. Give each upload its own build number with `xcodebuild archive ... CURRENT_PROJECT_VERSION=42`. A device or distribution build needs a signing team on the signing Mac. The app ID is `tech.wildflowers.wildkids.computers`.

## What differs from the desktop

`PlatformInfo` says which device runs the app, and screens ask `usePlatform()` before showing a control.

- There is no kiosk lock, fullscreen, or quit. Setup and the parent corner explain [Guided Access](https://support.apple.com/en-ca/111795) instead.
- A forgotten parent PIN is removed with **Remove parent PIN** in the Settings app under Wild Kids.
- The layout is never smaller than 1024 by 640. A smaller view asks for a wider page through its viewport meta and shows it smaller, with zoom locked. Controls grow to stay 44 points on the glass, up to 96 page pixels. A narrow iPad split reaches only about 35 points.
- The iPhone is landscape only. The iPad rotates and splits.
- A hardware keyboard or trackpad is detected when present.
- The on-screen keyboard covers the page rather than shrinking it, and WebKit pans to the focused box. A shrunken view on an iPhone was too short to show it. On an iPad, Paint moves the paper and its text box into the part that still shows. WebKit can keep answering touches in the slid position after the keyboard leaves, so `src/platform/keyboardScroll.ts` puts the page back.
- Hover styles apply only where a pointer can hover. WebKit otherwise leaves them under the last tap, so the [touch build gates them](../tools/hoverNeedsPointer.ts).

## Native host

The page reaches the system only through one [message handler](../ios/WildKids/HostHandler.swift), `wkHost`, which answers the app's own main frame. [`HostMessage.swift`](../ios/WildKids/HostMessage.swift) accepts six messages and refuses anything else: share PNGs to Photos or Files, print one PNG, save a backup, open a backup, ask whether a PIN reset is on, and turn that switch off once the PIN is gone. The page's side is [`iosHost.ts`](../src/platform/iosHost.ts). Sharing, printing, and backups sit behind the parent gate.

## Web contract

- The [scheme handler](../ios/WildKids/BundleHandler.swift) answers GET requests for `wkc://localhost/index.html` and its relative resources, without opening a socket. The [loader](../ios/WildKids/TouchBundle.swift) keeps paths inside the bundle and assigns MIME types. Add a type and a loader test together.
- A network blocking rule list loads before the page, with a dead proxy behind it and a restrictive response policy. New windows, external navigation, downloads, file selection, camera, microphone, motion, and location are disabled.
- Picture effects and encoding run in a worker (`worker-src 'self'`). If WebKit refuses it, the studio does the same work on the main thread. A worker that hangs silently delays the studio by ten seconds first.
- Data is in the web view's IndexedDB under the fixed origin, in the same documents as earlier releases, so a 0.2.0 player carries over. Changing the app ID, host, or scheme strands saved progress. Deleting the app or [WebKit eviction](https://webkit.org/blog/14403/updates-to-storage-policy/) removes it.
- The page sets the audio session to `playback`, so the silent switch does not silence spoken instructions. It saves when it goes to the background, and restarts from the entry if the web process ends.

[`PrivacyInfo.xcprivacy`](../ios/WildKids/PrivacyInfo.xcprivacy) declares no tracking and no collected data, and one use of `UserDefaults` for the PIN switch.

## Verify

The standalone checks run with Swift 6 on Linux or macOS. They cover resource delivery, navigation, and host messages, and with the last argument every file of the build.

```sh
(
  set -eu
  out=$(mktemp -d)
  trap 'rm -rf "$out"' EXIT
  swiftc -swift-version 6 -warnings-as-errors ios/WildKids/TouchBundle.swift ios/WildKids/HostMessage.swift ios/Tests/main.swift -o "$out/check"
  "$out/check" dist/touch
)
```

`npm run e2e:browser` runs the build in Chromium at iPad and iPhone sizes with a stand-in host. CI runs the same touch specs in Playwright's WebKit too, where a finger can tap but the paint stroke is a mouse drag, and builds the app for the simulator. Neither browser is the iOS web view, so check the following on a simulator, and on devices before release.

1. Launch offline, replay a spoken instruction, and check the first tap after returning from the background. On an iPhone, turn the silent switch on.
2. Update over an earlier release. Verify each child's progress and pictures.
3. Rotate and resize an iPad window. Check the edges, finger and Pencil drawing, and that nothing zooms or rubber-bands.
4. Run a picture effect. In Web Inspector, check that a worker exists.
5. Save one and several pictures, print, save a backup, open it, and cancel each. Turn on Remove parent PIN.
6. In a diagnostic build, attempt an outside navigation, popup, fetch, and camera request. Nothing leaves and no prompt appears.
7. Turn on Guided Access, type at the parent gate, and check that the adult can end the session.
