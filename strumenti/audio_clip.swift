// Estrae l'audio di un video e ne ritaglia uno spezzone in M4A (AAC), senza video.
// Uso: audio-clip <input> <output.m4a> [startSec] [durationSec]
// Stampa "durata" (secondi) dello spezzone prodotto.

import Foundation
import AVFoundation

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: audio-clip <input> <output.m4a> [startSec] [durationSec]\n".data(using: .utf8)!)
    exit(2)
}
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
let start = args.count > 3 ? (Double(args[3]) ?? 0) : 0
let want = args.count > 4 ? (Double(args[4]) ?? 10) : 10

let asset = AVURLAsset(url: inURL)
let sem = DispatchSemaphore(value: 0)
var exitCode: Int32 = 0
Task {
    do {
        let total = try await asset.load(.duration)
        let totalSec = CMTimeGetSeconds(total)
        let s0 = max(0, min(start, max(0, totalSec - 0.2)))
        let len = max(0.2, min(want, totalSec - s0))
        guard let export = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) else {
            throw NSError(domain: "audio-clip", code: 1, userInfo: [NSLocalizedDescriptionKey: "preset non disponibile"])
        }
        try? FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        if FileManager.default.fileExists(atPath: outURL.path) { try? FileManager.default.removeItem(at: outURL) }
        export.outputURL = outURL
        export.outputFileType = .m4a
        export.timeRange = CMTimeRange(start: CMTime(seconds: s0, preferredTimescale: 600), duration: CMTime(seconds: len, preferredTimescale: 600))
        await export.export()
        if export.status != .completed {
            throw export.error ?? NSError(domain: "audio-clip", code: 2, userInfo: [NSLocalizedDescriptionKey: "export fallito (\(export.status.rawValue))"])
        }
        print(String(format: "%.2f", len))
        exitCode = 0
    } catch {
        FileHandle.standardError.write("audio-clip: \(error.localizedDescription)\n".data(using: .utf8)!)
        exitCode = 1
    }
    sem.signal()
}
sem.wait()
exit(exitCode)
