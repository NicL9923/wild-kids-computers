import Foundation

/// One file the page hands over. The name is checked, so it is safe to use as a path component.
struct HostFile: Equatable, Sendable {
    let name: String
    let bytes: Data
}

/// Why a message got no result. The page turns `message` back into a BridgeError.
struct HostRefusal: Error, Equatable {
    enum Code: String {
        case invalidArgument = "invalid-argument"
        case tooLarge = "too-large"
        case storageFull = "storage-full"
        case forbidden
        case io
    }

    let code: Code
    let detail: String

    var message: String { "\(code.rawValue): \(detail)" }

    static func invalid(_ detail: String) -> HostRefusal { HostRefusal(code: .invalidArgument, detail: detail) }
    static func tooLarge(_ detail: String) -> HostRefusal { HostRefusal(code: .tooLarge, detail: detail) }
}

/// The messages the page may send through `wkHost`, checked before anything native happens.
/// Mirrors HostRequest in src/platform/iosHost.ts. Foundation only, so ios/Tests can check it.
enum HostMessage: Equatable, Sendable {
    case savePictures([HostFile])
    case printPicture(Data)
    case saveBackup(HostFile)
    case openBackup
    case pinResetAsked
    case finishPinReset

    static let maxPictureBytes = 16 * 1024 * 1024
    static let maxPictures = 2000
    /// The most one message carries, for a backup or for all the pictures of one share.
    static let maxTransferBytes = 256 * 1024 * 1024
    static let pictureExtension = "png"
    static let backupExtension = "zip"

    private static let pngSignature = Data([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

    static func parse(_ body: Any) throws(HostRefusal) -> HostMessage {
        guard let fields = body as? [String: Any], let type = fields["type"] as? String else {
            throw .invalid("The message has no type.")
        }
        switch type {
        case "savePictures":
            try expect(fields, ["type", "pictures"])
            guard let list = fields["pictures"] as? [Any], !list.isEmpty else {
                throw .invalid("There is no picture to save.")
            }
            guard list.count <= maxPictures else { throw .tooLarge("There are too many pictures.") }
            var files: [HostFile] = []
            var taken: Set<String> = []
            var total = 0
            for item in list {
                guard let picture = item as? [String: Any] else { throw .invalid("A picture is not an object.") }
                try expect(picture, ["name", "data"])
                let file = HostFile(
                    name: try name(picture["name"], extension: pictureExtension),
                    bytes: try png(picture["data"])
                )
                guard taken.insert(file.name.lowercased()).inserted else { throw .invalid("Two pictures share a name.") }
                total += file.bytes.count
                guard total <= maxTransferBytes else { throw .tooLarge("The pictures are too large together.") }
                files.append(file)
            }
            return .savePictures(files)
        case "printPicture":
            try expect(fields, ["type", "data"])
            return .printPicture(try png(fields["data"]))
        case "saveBackup":
            try expect(fields, ["type", "name", "data"])
            return .saveBackup(HostFile(
                name: try name(fields["name"], extension: backupExtension),
                bytes: try bytes(fields["data"], limit: maxTransferBytes)
            ))
        case "openBackup":
            try expect(fields, ["type"])
            return .openBackup
        case "pinResetAsked":
            try expect(fields, ["type"])
            return .pinResetAsked
        case "finishPinReset":
            try expect(fields, ["type"])
            return .finishPinReset
        default:
            throw .invalid("The message type is unknown.")
        }
    }

    private static func expect(_ fields: [String: Any], _ keys: Set<String>) throws(HostRefusal) {
        guard Set(fields.keys) == keys else { throw .invalid("The message has the wrong fields.") }
    }

    /// An export file stem, as in src/core/platform/names.ts, with an optional count that keeps
    /// two files apart, then the one extension this message may write.
    private static func name(_ value: Any?, extension ext: String) throws(HostRefusal) -> String {
        let pattern = "[A-Za-z0-9][A-Za-z0-9 _-]{0,69}\\.\(ext)"
        guard let name = value as? String,
              name.range(of: pattern, options: .regularExpression) == name.startIndex..<name.endIndex
        else { throw .invalid("The file name is not allowed.") }
        return name
    }

    private static func bytes(_ value: Any?, limit: Int) throws(HostRefusal) -> Data {
        guard let text = value as? String else { throw .invalid("The data is not text.") }
        // Refuse by length first, so an oversized message is never decoded.
        guard text.utf8.count <= (limit + 2) / 3 * 4 else { throw .tooLarge("The file is too large.") }
        guard let data = Data(base64Encoded: text), !data.isEmpty else { throw .invalid("The data is not base64.") }
        guard data.count <= limit else { throw .tooLarge("The file is too large.") }
        return data
    }

    private static func png(_ value: Any?) throws(HostRefusal) -> Data {
        let data = try bytes(value, limit: maxPictureBytes)
        guard data.starts(with: pngSignature) else { throw .invalid("The picture is not a PNG.") }
        return data
    }
}
