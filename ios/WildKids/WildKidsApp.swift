import Network
import SwiftUI
import WebKit

@main
struct WildKidsApp: App {
    var body: some Scene {
        WindowGroup {
            GuideView()
                // The web view stays inside the safe area. The page color (--wk-color-page) fills
                // the rest, around the notch and the home indicator.
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(red: 0xEE / 255, green: 0xF5 / 255, blue: 0xE6 / 255).ignoresSafeArea())
                // The keyboard covers the page instead of shrinking it. On an iPhone the shrunken
                // view is too short to show the box being typed in, so WebKit pans to it instead.
                .ignoresSafeArea(.keyboard)
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
        }
    }
}

private struct GuideView: View {
    @State private var rules: WKContentRuleList?
    @State private var failed = false

    var body: some View {
        if failed {
            Button {
                failed = false
            } label: {
                Image(systemName: "arrow.clockwise.circle.fill")
                    .font(.largeTitle)
                    .frame(minWidth: 64, minHeight: 64)
            }
            .accessibilityLabel("Reload")
        } else if let rules {
            GuideWebView(rules: rules, failed: $failed)
        } else {
            // Never start the renderer without the network block in place.
            ProgressView().task {
                do {
                    rules = try await WKContentRuleListStore.default().compileContentRuleList(
                        forIdentifier: "offline",
                        encodedContentRuleList: """
                        [
                            {"trigger":{"url-filter":"^https?:"},"action":{"type":"block"}},
                            {"trigger":{"url-filter":"^wss?:"},"action":{"type":"block"}},
                            {"trigger":{"url-filter":"^ftp:"},"action":{"type":"block"}},
                            {"trigger":{"url-filter":"^file:"},"action":{"type":"block"}}
                        ]
                        """
                    )
                    failed = rules == nil
                } catch {
                    failed = true
                }
            }
        }
    }
}

private struct GuideWebView: UIViewRepresentable {
    let rules: WKContentRuleList
    @Binding var failed: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator(failed: $failed)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        // Route any unexpected network traffic to a dead loopback discard proxy with failover off.
        // Local wkc:// requests are served by BundleHandler and never enter the network stack.
        let store = WKWebsiteDataStore.default()
        var proxy = ProxyConfiguration(
            httpCONNECTProxy: .hostPort(host: .ipv4(.loopback), port: 9),
            tlsOptions: nil
        )
        proxy.allowFailover = false
        store.proxyConfigurations = [proxy]
        config.websiteDataStore = store
        config.setURLSchemeHandler(BundleHandler(), forURLScheme: TouchBundle.scheme)
        config.userContentController.add(rules)
        // Saving, printing, and opening files. HostHandler checks who asks and what they send.
        config.userContentController.addScriptMessageHandler(HostHandler(), contentWorld: .page, name: HostHandler.name)
        // Peer connections and streaming transports can bypass CSP fetch expectations.
        // Older iOS versions have no geolocation permission delegate.
        config.userContentController.addUserScript(WKUserScript(source: """
            for (const key of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebSocket', 'EventSource',
                               'Notification', 'SpeechRecognition', 'webkitSpeechRecognition']) {
                Reflect.defineProperty(window, key, {value: undefined, configurable: false, writable: false});
            }
            for (const key of ['geolocation', 'clipboard', 'share', 'canShare']) {
                Reflect.defineProperty(Navigator.prototype, key, {value: undefined, configurable: false, writable: false});
            }
            """, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.preferences.isFraudulentWebsiteWarningEnabled = false
        config.allowsAirPlayForMediaPlayback = false
        config.allowsPictureInPictureMediaPlayback = false
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .video
        config.writingToolsBehavior = .none

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        #if DEBUG
        // Web Inspector attaches only when asked. A release build stays closed.
        webView.isInspectable = true
        #endif
        webView.allowsLinkPreview = false
        webView.allowsBackForwardNavigationGestures = false
        webView.isMultipleTouchEnabled = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        // The page fits its view, so nothing outside it should show through.
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.load(URLRequest(url: TouchBundle.entry))
        return webView
    }

    // Preserve the live page, lesson and audio through SwiftUI layout changes.
    func updateUIView(_ webView: WKWebView, context: Context) {}

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        let failed: Binding<Bool>

        init(failed: Binding<Bool>) {
            self.failed = failed
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard action.targetFrame?.isMainFrame == true, !action.shouldPerformDownload,
                  action.request.httpMethod == "GET", let url = action.request.url,
                  TouchBundle.canNavigate(to: url) else { return .cancel }
            return .allow
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.load(URLRequest(url: TouchBundle.entry))
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if TouchBundle.shouldShowLoadFailure(error, hasLoadedPage: webView.url != nil) {
                failed.wrappedValue = true
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            if TouchBundle.shouldShowLoadFailure(error, hasLoadedPage: webView.url != nil) {
                failed.wrappedValue = true
            }
        }

        func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin,
                     initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision { .deny }

        func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin,
                     initiatedBy frame: WKFrameInfo) async -> WKPermissionDecision { .deny }

        @available(iOS 27.0, *)
        func webView(_ webView: WKWebView, requestGeolocationPermissionFor origin: WKSecurityOrigin,
                     initiatedBy frame: WKFrameInfo) async -> WKPermissionDecision { .deny }

        func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                     initiatedByFrame frame: WKFrameInfo) async -> [URL]? { nil }

        func webView(_ webView: WKWebView, contextMenuConfigurationFor elementInfo: WKContextMenuElementInfo)
            async -> UIContextMenuConfiguration? { nil }
    }
}
