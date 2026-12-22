# Wild Kids on iPhone and iPad

The SwiftUI app runs the shared [field guide](curriculum.md) in one WKWebView. It requires iOS or iPadOS 18.4 or later for [Ogg Opus audio in WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/). There are no native package dependencies.

## Build

Use the Node version in `.node-version`. From the repository root, run the following on a fresh checkout.

```sh
npm ci
node node_modules/electron/install.js
npm run build:touch
test -s dist/touch/index.html
```

Rebuild the touch entry after changing the web app, clips or assets. Open `ios/WildKids.xcodeproj` in Xcode and run the shared `WildKids` scheme on an iPhone or iPad simulator. The Copy Bundle Resources phase includes `dist/touch` as a folder, preserving Vite's hashed names and relative paths inside `WildKids.app/touch`. Keep generated files out of Git.

For an unsigned simulator build on a Mac with Xcode, use the following command.

```sh
xcodebuild build -project ios/WildKids.xcodeproj -scheme WildKids \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "${TMPDIR}/WildKidsDerivedData" CODE_SIGNING_ALLOWED=NO
```

On LaptopServer, run the following from the checkout under `/home/nic`. The build compares the bundled resources with the Vite output.

```sh
eval "$(x86sim dev env)"
derived="$HOME/scratch/WildKids-$(basename "$PWD")"
~/.agents/tools/linux-heavy-lock.sh x86sim tool xcodebuild build \
  -project "$PWD/ios/WildKids.xcodeproj" -scheme WildKids \
  -configuration Debug -destination 'platform=iOS Simulator,name=iphone18pro' \
  -derivedDataPath "$derived" CODE_SIGNING_ALLOWED=NO
diff -qr dist/touch "$derived/Build/Products/Debug-iphonesimulator/WildKids.app/touch"
```

For a device or distribution build, use a signing team and a provisioned app ID on the signing Mac. The project defaults to `tech.wildflowers.wildkids.computers`. It has no signing identity configured. Keep simulator signing overrides out of archives.

## Web contract

- The [scheme handler](../ios/WildKids/BundleHandler.swift) answers GET requests at `wkc://localhost/index.html` and its relative resource URLs. [WKURLSchemeHandler](https://developer.apple.com/documentation/webkit/wkurlschemehandler) reads the signed bundle without opening a socket. The [loader](../ios/WildKids/TouchBundle.swift) restricts paths to the touch directory and assigns MIME types for modules, CSS, fonts, images, audio and text. Add a type and a loader test together when introducing a new file format.
- Use same-origin ES modules and `fetch` with relative URLs. Audio uses whole-file reads and Web Audio decoding. The handler has no range or streaming API. Keep instructions replayable after an interruption or a suspended audio context.
- Keep navigation in memory or use fragments on the entry URL. There is no history fallback to another HTML page. New windows, external navigation, downloads, file selection, camera, microphone, motion and location access are disabled. The host installs a network blocking rule list before loading the entry and adds a restrictive response policy to the HTML's own CSP. There is no native message bridge, Electron preload or remote content. The current policy does not enable web workers.
- Use the browser storage adapter. The fixed origin and [persistent WebKit store](https://developer.apple.com/documentation/webkit/wkwebsitedatastore) let IndexedDB and localStorage survive normal relaunches. One scene keeps two windows from editing the same profile concurrently. Changing the app ID, host or scheme can strand saved progress. Deleting the app or [WebKit storage eviction](https://webkit.org/blog/14403/updates-to-storage-policy/) can remove data. There is no cloud backup in the app. A terminated web process restarts at the entry, so save completed changes as they happen.
- SwiftUI keeps the web view inside the safe area. Use a device-width viewport and normal scrolling for lists. The host disables native history swipes and page pinch zoom. Handle back swipes in the guide and two-pointer zoom on the drawing surface. Apply `touch-action: none` to that surface so WebKit delivers finger and Pencil pointer events during gestures.

## Verify

Run the standalone resource and navigation checks with Swift 6 on Linux or macOS. These exercise binary delivery, MIME types, invalid origins, path traversal, symlink escapes and missing files. The final argument also checks every file from the touch build. Omit it to test just the loader fixtures.

```sh
(
  set -eu
  out=$(mktemp -d)
  trap 'rm -rf "$out"' EXIT
  swiftc -swift-version 6 -warnings-as-errors ios/WildKids/TouchBundle.swift ios/WildKids/HostMessage.swift ios/Tests/main.swift -o "$out/check"
  "$out/check" dist/touch
)
```

Before release, check the real touch bundle on both device sizes. Compilation and loader checks alone cannot verify WebKit behavior.

1. Launch offline, play and replay a spoken lesson, and inspect the illustrations and fonts. Check the first tap after returning from the background.
2. Change profiles, complete a lesson and draw a picture. Relaunch, then install an update over the existing app. Verify the right child still owns each save.
3. Rotate both ways, open the keyboard and resize an iPad window. Check the edges, finger drawing, Apple Pencil pressure on supported hardware, two-finger zoom, scrolling and the guide's back swipe.
4. In a diagnostic build, attempt an external navigation, popup, download, remote image, fetch and camera request. Verify no outbound traffic, system picker, permission prompt or external app opens.
5. A grown-up can use [Guided Access](https://support.apple.com/en-ca/111795) to keep the device in the app. Leave touch enabled, and allow the software keyboard if the parent gate needs it. Check that the adult can end the session. The app hides system overlays during play. Only the operating system can enforce a single-app session.
