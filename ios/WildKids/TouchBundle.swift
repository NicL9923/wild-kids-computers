import Foundation

/// WebKit persists data by origin. Keep both names stable across app updates.
struct TouchBundle: Sendable {
    static let scheme = "wkc"
    static let entry = URL(string: "\(scheme)://localhost/index.html")!

    enum Failure: Error {
        case foreignOrigin, invalidPath, unsupportedType, missingFile
    }

    struct Resource {
        let bytes: Data
        let type: String
    }

    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript", "mjs": "text/javascript",
        "css": "text/css", "json": "application/json", "txt": "text/plain; charset=utf-8",
        "svg": "image/svg+xml", "png": "image/png", "webp": "image/webp", "jpg": "image/jpeg",
        "jpeg": "image/jpeg", "woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf",
        "ogg": "audio/ogg", "opus": "audio/ogg"
    ]

    private let root: URL

    init(root: URL) {
        self.root = root.resolvingSymlinksInPath()
    }

    private static func hasLocalOrigin(_ url: URL) -> Bool {
        url.scheme == scheme && url.host == entry.host && url.port == nil
            && url.user == nil && url.password == nil
    }

    static func canNavigate(to url: URL) -> Bool {
        hasLocalOrigin(url) && url.path(percentEncoded: true) == entry.path && url.query == nil
    }

    static func shouldShowLoadFailure(errorDomain: String, errorCode: Int, hasLoadedPage: Bool) -> Bool {
        if hasLoadedPage { return false }
        // NSURLErrorCancelled (-999), WebKitErrorFrameLoadInterruptedByPolicyChange (102),
        // and WebKitErrorContentBlockerBlocked (104) come from intentional cancellations and blocks.
        if errorDomain == "NSURLErrorDomain" && errorCode == -999 { return false }
        if errorDomain == "WebKitErrorDomain" && (errorCode == 102 || errorCode == 104) { return false }
        return true
    }

    static func shouldShowLoadFailure(_ error: Error, hasLoadedPage: Bool) -> Bool {
        let nsError = error as NSError
        return shouldShowLoadFailure(errorDomain: nsError.domain, errorCode: nsError.code, hasLoadedPage: hasLoadedPage)
    }

    func read(_ url: URL) throws -> Resource {
        guard Self.hasLocalOrigin(url) else { throw Failure.foreignOrigin }
        let path = url.path(percentEncoded: true)
        guard path.hasPrefix("/") else { throw Failure.invalidPath }
        var file = root
        for part in path.dropFirst().split(separator: "/", omittingEmptySubsequences: false) {
            guard let name = part.removingPercentEncoding, !name.isEmpty, !name.hasPrefix("."),
                  !name.contains("/"), !name.contains("\\"), !name.contains("\0")
            else { throw Failure.invalidPath }
            file.appendPathComponent(name)
        }
        file = file.resolvingSymlinksInPath()
        guard file.path.hasPrefix(root.path + "/") else { throw Failure.invalidPath }
        guard let type = Self.types[file.pathExtension.lowercased()] else { throw Failure.unsupportedType }
        guard let bytes = try? Data(contentsOf: file, options: .mappedIfSafe) else { throw Failure.missingFile }
        return Resource(bytes: bytes, type: type)
    }
}
