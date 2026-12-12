import WebKit

@MainActor
final class BundleHandler: NSObject, WKURLSchemeHandler {
    private let bundle = TouchBundle(root: Bundle.main.bundleURL.appending(path: "touch", directoryHint: .isDirectory))
    private var loading: [ObjectIdentifier: Task<Void, Never>] = [:]

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard task.request.httpMethod == "GET", let url = task.request.url else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }

        // File reads can overlap. WebKit must receive no callbacks after stop, so
        // cancellation and delivery both run on the main actor with no intervening await.
        let key = ObjectIdentifier(task)
        loading[key] = Task { [bundle] in
            defer { loading[key] = nil }
            let result = await Task.detached(priority: .userInitiated) { try bundle.read(url) }.result
            guard !Task.isCancelled else { return }
            guard case .success(let resource) = result,
                  let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: [
                    "Content-Type": resource.type,
                    "Content-Length": String(resource.bytes.count),
                    "Cache-Control": "no-store",
                    "X-Content-Type-Options": "nosniff",
                    "Content-Security-Policy": """
                    default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; \
                    img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; \
                    connect-src 'self'; worker-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; \
                    sandbox allow-same-origin allow-scripts allow-forms
                    """,
                    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), accelerometer=(), gyroscope=()"
                  ])
            else {
                task.didFailWithError(URLError(.fileDoesNotExist))
                return
            }
            task.didReceive(response)
            task.didReceive(resource.bytes)
            task.didFinish()
        }
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {
        loading.removeValue(forKey: ObjectIdentifier(task))?.cancel()
    }
}
