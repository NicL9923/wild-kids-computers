import UIKit
import UniformTypeIdentifiers
import WebKit

/// The page's one door to the system: the share sheet, printing, and the document picker, which a
/// web view under this app's network block cannot reach. It answers only the app's own main frame,
/// shows one system screen at a time, and answers each message once.
@MainActor
final class HostHandler: NSObject, WKScriptMessageHandlerWithReply {
    static let name = "wkHost"
    /// The Settings.bundle switch that stands in for deleting app.json on a desktop.
    private static let pinResetKey = "removeParentPin"

    private var busy = false

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void
    ) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.protocol == TouchBundle.scheme,
              origin.host == TouchBundle.entry.host, let webView = message.webView
        else {
            replyHandler(nil, HostRefusal(code: .forbidden, detail: "Only the app's own page may ask.").message)
            return
        }
        let request: HostMessage
        do throws(HostRefusal) {
            request = try HostMessage.parse(message.body)
        } catch {
            replyHandler(nil, error.message)
            return
        }
        Task {
            do {
                replyHandler(try await perform(request, in: webView), nil)
            } catch let refusal as HostRefusal {
                replyHandler(nil, refusal.message)
            } catch let error as CocoaError where error.code == .fileWriteOutOfSpace {
                replyHandler(nil, HostRefusal(code: .storageFull, detail: "The device is full.").message)
            } catch {
                replyHandler(nil, HostRefusal(code: .io, detail: error.localizedDescription).message)
            }
        }
    }

    private func perform(_ request: HostMessage, in webView: WKWebView) async throws -> [String: Any] {
        // The switch is read and turned off separately, so it stays on until the PIN is gone.
        if request == .pinResetAsked {
            return ["reset": UserDefaults.standard.bool(forKey: Self.pinResetKey)]
        }
        if request == .finishPinReset {
            UserDefaults.standard.set(false, forKey: Self.pinResetKey)
            return [:]
        }

        guard !busy, let presenter = webView.window?.rootViewController, presenter.presentedViewController == nil
        else { throw HostRefusal(code: .io, detail: "Another system screen is open.") }
        busy = true
        defer { busy = false }

        switch request {
        case .savePictures(let files):
            return try await withTemporaryFiles(files) { urls in
                ["result": await share(urls, from: webView, presenter: presenter) ? "saved" : "cancelled"]
            }
        case .printPicture(let png):
            return ["result": try await printPicture(png, from: webView) ? "printed" : "cancelled"]
        case .saveBackup(let file):
            return try await withTemporaryFiles([file]) { urls in
                let picker = UIDocumentPickerViewController(forExporting: urls, asCopy: true)
                return ["result": await DocumentChoice().run(picker, from: presenter) == nil ? "cancelled" : "saved"]
            }
        case .openBackup:
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.data], asCopy: true)
            guard let url = await DocumentChoice().run(picker, from: presenter) else { return ["data": NSNull()] }
            defer { try? FileManager.default.removeItem(at: url) }
            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
            guard size <= HostMessage.maxTransferBytes else { throw HostRefusal.tooLarge("That file is too large.") }
            return ["data": try Data(contentsOf: url).base64EncodedString()]
        case .pinResetAsked, .finishPinReset:
            return [:]
        }
    }

    /// Writes the files to a new directory, and removes it when the system screen is done.
    private func withTemporaryFiles(
        _ files: [HostFile],
        _ use: @MainActor ([URL]) async throws -> [String: Any]
    ) async throws -> [String: Any] {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "export-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: directory) }
        let urls = try files.map { file in
            let url = directory.appending(path: file.name, directoryHint: .notDirectory)
            try file.bytes.write(to: url, options: .atomic)
            return url
        }
        return try await use(urls)
    }

    private func share(_ urls: [URL], from webView: WKWebView, presenter: UIViewController) async -> Bool {
        let sheet = UIActivityViewController(activityItems: urls, applicationActivities: nil)
        // An iPad shows the sheet as a popover, which needs an anchor.
        sheet.popoverPresentationController?.sourceView = webView
        sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 0, height: 0)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        return await withCheckedContinuation { continuation in
            let answer = OneAnswer(continuation)
            sheet.completionWithItemsHandler = { [weak sheet] activity, completed, _, _ in
                MainActor.assumeIsolated {
                    // Backing out of one activity calls this and leaves the sheet up: wait for the end.
                    guard completed || activity == nil || sheet?.presentingViewController == nil else { return }
                    answer.give(completed)
                }
            }
            presenter.present(sheet, animated: true)
        }
    }

    private func printPicture(_ png: Data, from webView: WKWebView) async throws -> Bool {
        guard UIPrintInteractionController.isPrintingAvailable, let image = UIImage(data: png) else {
            throw HostRefusal(code: .io, detail: "This picture cannot be printed here.")
        }
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general
        info.jobName = "Wild Kids picture"
        info.orientation = image.size.width > image.size.height ? .landscape : .portrait
        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printingItem = image
        let outcome: Result<Bool, HostRefusal> = await withCheckedContinuation { continuation in
            let answer = OneAnswer(continuation)
            let finished: UIPrintInteractionController.CompletionHandler = { _, completed, error in
                let failure = error?.localizedDescription
                MainActor.assumeIsolated {
                    if let failure {
                        answer.give(.failure(HostRefusal(code: .io, detail: failure)))
                    } else {
                        answer.give(.success(completed))
                    }
                }
            }
            let shown: Bool
            if UIDevice.current.userInterfaceIdiom == .pad {
                let anchor = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
                shown = controller.present(from: anchor, in: webView, animated: true, completionHandler: finished)
            } else {
                shown = controller.present(animated: true, completionHandler: finished)
            }
            if !shown { answer.give(.failure(HostRefusal(code: .io, detail: "The print screen did not open."))) }
        }
        return try outcome.get()
    }
}

/// A system screen can report its end more than once. Only the first report resumes the caller.
@MainActor
private final class OneAnswer<Value: Sendable> {
    private var waiting: CheckedContinuation<Value, Never>?

    init(_ waiting: CheckedContinuation<Value, Never>) {
        self.waiting = waiting
    }

    func give(_ value: Value) {
        waiting?.resume(returning: value)
        waiting = nil
    }
}

/// One document picker from opening to closing: the chosen file, or nil for a cancel. A swipe
/// down counts as a cancel.
@MainActor
private final class DocumentChoice: NSObject, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
    private var answer: OneAnswer<URL?>?

    func run(_ picker: UIDocumentPickerViewController, from presenter: UIViewController) async -> URL? {
        await withCheckedContinuation { continuation in
            answer = OneAnswer(continuation)
            picker.delegate = self
            picker.presentationController?.delegate = self
            presenter.present(picker, animated: true)
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        answer?.give(urls.first)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        answer?.give(nil)
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        answer?.give(nil)
    }
}
