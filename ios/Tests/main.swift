// Standalone Swift check, runnable without WebKit or a booted simulator.
import Foundation

let files = FileManager.default
let scratch = files.temporaryDirectory.appendingPathComponent(UUID().uuidString)
let root = scratch.appendingPathComponent("touch")
let assets = root.appendingPathComponent("assets")
try files.createDirectory(at: assets, withIntermediateDirectories: true)
defer { try? files.removeItem(at: scratch) }

let bundle = TouchBundle(root: root)
let origin = "wkc://localhost"
let html = Data("<!doctype html>".utf8)
try html.write(to: root.appendingPathComponent("index.html"))
let document = try bundle.read(TouchBundle.entry)
precondition(document.bytes == html && document.type == "text/html; charset=utf-8")
precondition(TouchBundle.canNavigate(to: TouchBundle.entry))
precondition(TouchBundle.canNavigate(to: URL(string: "\(origin)/index.html#lesson")!))

for (ext, mime) in [
    ("js", "text/javascript"), ("css", "text/css"), ("svg", "image/svg+xml"),
    ("ogg", "audio/ogg"), ("woff2", "font/woff2"), ("txt", "text/plain; charset=utf-8")
] {
    let bytes = Data([0, 0xff]) + Data(ext.utf8)
    try bytes.write(to: assets.appendingPathComponent("a b.\(ext)"))
    let url = URL(string: "\(origin)/assets/a%20b.\(ext)?v=1")!
    let resource = try bundle.read(url)
    precondition(resource.type == mime && resource.bytes == bytes, "Incorrect resource for \(url)")
    precondition(!TouchBundle.canNavigate(to: url))
}

func expectRefusal(_ address: String, _ reason: TouchBundle.Failure) throws {
    let url = URL(string: address)!
    precondition(!TouchBundle.canNavigate(to: url), "Allowed navigation to \(address)")
    do {
        _ = try bundle.read(url)
        fatalError("Served \(address)")
    } catch let error as TouchBundle.Failure {
        precondition(error == reason, "Unexpected \(error) for \(address)")
    }
}

for address in [
    "https://localhost", "file://localhost", "wkc://other", "wkc://localhost.evil",
    "wkc://localhost:80", "wkc://kid@localhost", "wkc://kid:pass@localhost"
] {
    try expectRefusal(address + "/index.html", .foreignOrigin)
}

let outside = scratch.appendingPathComponent("touch-other.js")
try html.write(to: outside)
try files.createSymbolicLink(at: assets.appendingPathComponent("link.js"), withDestinationURL: outside)
for path in [
    "/../touch-other.js", "/%2e%2e/touch-other.js", "/assets/link.js", "/.hidden.js",
    "/assets//a.js", "/a%2Fb.js", "/a%5Cb.js", "/a%00b.js", "/"
] {
    try expectRefusal(origin + path, .invalidPath)
}
try expectRefusal(origin + "/settings.plist", .unsupportedType)
try expectRefusal(origin + "/missing.js", .missingFile)
precondition(!TouchBundle.canNavigate(to: URL(string: "\(origin)/index.html?next=other")!))

// Navigation failure filtering keeps the live web view intact on intentional cancellations,
// policy/content-blocker interruptions, and post-load failures.
for (domain, code) in [
    ("NSURLErrorDomain", -999),
    ("WebKitErrorDomain", 102),
    ("WebKitErrorDomain", 104)
] {
    precondition(!TouchBundle.shouldShowLoadFailure(errorDomain: domain, errorCode: code, hasLoadedPage: false))
    precondition(!TouchBundle.shouldShowLoadFailure(errorDomain: domain, errorCode: code, hasLoadedPage: true))
    let error = NSError(domain: domain, code: code, userInfo: nil)
    precondition(!TouchBundle.shouldShowLoadFailure(error, hasLoadedPage: false))
    precondition(!TouchBundle.shouldShowLoadFailure(error, hasLoadedPage: true))
}
for (domain, code) in [
    ("NSURLErrorDomain", -1100),
    ("NSURLErrorDomain", -1002),
    ("WebKitErrorDomain", 101),
    ("NSCocoaErrorDomain", 260)
] {
    precondition(TouchBundle.shouldShowLoadFailure(errorDomain: domain, errorCode: code, hasLoadedPage: false))
    precondition(!TouchBundle.shouldShowLoadFailure(errorDomain: domain, errorCode: code, hasLoadedPage: true))
    let error = NSError(domain: domain, code: code, userInfo: nil)
    precondition(TouchBundle.shouldShowLoadFailure(error, hasLoadedPage: false))
    precondition(!TouchBundle.shouldShowLoadFailure(error, hasLoadedPage: true))
}
print("Bundle delivery, navigation, failure filtering and rejection checks passed.")

// The native host takes exactly the messages src/platform/iosHost.ts sends, and nothing else.
let png = Data([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
let encoded = png.base64EncodedString()

func accepts(_ body: [String: Any], _ expected: HostMessage) {
    do throws(HostRefusal) {
        let parsed = try HostMessage.parse(body)
        precondition(parsed == expected, "Parsed \(body) as \(parsed)")
    } catch {
        fatalError("Refused \(body): \(error.message)")
    }
}

func refuses(_ body: Any, _ code: HostRefusal.Code) {
    do throws(HostRefusal) {
        _ = try HostMessage.parse(body)
        fatalError("Accepted \(body)")
    } catch {
        precondition(error.code == code, "Unexpected \(error.message) for \(body)")
    }
}

accepts(
    ["type": "savePictures", "pictures": [["name": "Sun 1.png", "data": encoded], ["name": "Sun 1 2.png", "data": encoded]]],
    .savePictures([HostFile(name: "Sun 1.png", bytes: png), HostFile(name: "Sun 1 2.png", bytes: png)])
)
accepts(["type": "printPicture", "data": encoded], .printPicture(png))
accepts(
    ["type": "saveBackup", "name": "Family.zip", "data": "AAE="],
    .saveBackup(HostFile(name: "Family.zip", bytes: Data([0, 1])))
)
accepts(["type": "openBackup"], .openBackup)
accepts(["type": "pinResetAsked"], .pinResetAsked)
accepts(["type": "finishPinReset"], .finishPinReset)

refuses("openBackup", .invalidArgument)
refuses(["type": "eraseEverything"], .invalidArgument)
refuses(["type": "takePinReset"], .invalidArgument)
refuses(["type": "openBackup", "path": "/etc/passwd"], .invalidArgument)
refuses(["type": "savePictures", "pictures": [Any]()] as [String: Any], .invalidArgument)
let sameName = [["name": "a.png", "data": encoded], ["name": "A.png", "data": encoded]]
refuses(["type": "savePictures", "pictures": sameName] as [String: Any], .invalidArgument)
refuses(["type": "printPicture", "data": "AAE="], .invalidArgument)
refuses(["type": "printPicture", "data": "not base64!"], .invalidArgument)
refuses(["type": "printPicture", "data": String(repeating: "A", count: HostMessage.maxPictureBytes * 2)], .tooLarge)
for name in ["../a.png", "a/b.png", ".png", " a.png", "a.png\n", "a.sh", "a.zip", "a.png.sh", ""] {
    refuses(["type": "savePictures", "pictures": [["name": name, "data": encoded]]] as [String: Any], .invalidArgument)
}
refuses(["type": "saveBackup", "name": "a.png", "data": "AAE="], .invalidArgument)
precondition(HostRefusal.invalid("x").message == "invalid-argument: x")
print("Host message checks passed.")

// Optionally exercise every file Vite actually emitted through the same loader.
if let directory = CommandLine.arguments.dropFirst().first {
    let output = URL(fileURLWithPath: directory, isDirectory: true)
    let built = TouchBundle(root: output)
    let entry = try built.read(TouchBundle.entry)
    precondition(!entry.bytes.isEmpty, "Empty touch entry")
    let paths = try files.subpathsOfDirectory(atPath: output.path)
    var count = 0
    for path in paths {
        let file = output.appendingPathComponent(path)
        guard try file.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true else { continue }
        let request = TouchBundle.entry.deletingLastPathComponent().appendingPathComponent(path)
        do {
            let loaded = try built.read(request)
            let expected = try Data(contentsOf: file)
            precondition(loaded.bytes == expected, "Wrong bytes for \(path)")
            count += 1
        } catch {
            fatalError("Cannot load \(path) from the touch bundle: \(error)")
        }
    }
    print("Verified \(count) bundled files.")
}
