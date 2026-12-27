// Ottimizza un'immagine: ridimensiona (senza ingrandire), corregge l'orientamento,
// appiattisce l'eventuale trasparenza su bianco e salva in JPEG.
// Uso: ottimizza <input> <output.jpg> <maxDim> <qualita 0-100> [cropW cropH]
// Con cropW cropH (es. 3 2) ritaglia al centro l'immagine al rapporto indicato.
// Stampa "larghezza altezza" dell'immagine prodotta.

import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 5 || args.count == 7, let maxDim = Int(args[3]), let quality = Double(args[4]) else {
    FileHandle.standardError.write("usage: ottimizza <input> <output.jpg> <maxDim> <quality> [cropW cropH]\n".data(using: .utf8)!)
    exit(2)
}
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])

guard let src = CGImageSourceCreateWithURL(inURL as CFURL, nil) else { exit(1) }
let origProps = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any] ?? [:]
let origW = origProps[kCGImagePropertyPixelWidth] as? Int ?? 0
let origH = origProps[kCGImagePropertyPixelHeight] as? Int ?? 0
let longest = max(origW, origH)
let target = longest > 0 ? min(maxDim, longest) : maxDim

let opts: [CFString: Any] = [
    kCGImageSourceCreateThumbnailFromImageAlways: true,
    kCGImageSourceThumbnailMaxPixelSize: target,
    kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceShouldCacheImmediately: true
]
guard var img = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { exit(1) }

// Ritaglio centrale al rapporto richiesto (es. 3:2)
if args.count == 7, let cw = Double(args[5]), let ch = Double(args[6]), cw > 0, ch > 0 {
    let targetRatio = cw / ch
    let w = img.width
    let h = img.height
    let currentRatio = Double(w) / Double(h)
    if abs(currentRatio - targetRatio) / targetRatio > 0.005 {
        var cropRect: CGRect
        if currentRatio > targetRatio {
            // troppo larga: taglio ai lati
            let newW = Int((Double(h) * targetRatio).rounded())
            let x = (w - newW) / 2
            cropRect = CGRect(x: x, y: 0, width: newW, height: h)
        } else {
            // troppo alta: taglio sopra e sotto
            let newH = Int((Double(w) / targetRatio).rounded())
            let y = (h - newH) / 2
            cropRect = CGRect(x: 0, y: y, width: w, height: newH)
        }
        if let cropped = img.cropping(to: cropRect) {
            img = cropped
        }
    }
}

let w = img.width
let h = img.height
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
guard let ctx = CGContext(
    data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
    space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else { exit(1) }
ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
ctx.interpolationQuality = .high
ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
guard let outImg = ctx.makeImage() else { exit(1) }

try? FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
guard let dest = CGImageDestinationCreateWithURL(outURL as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { exit(1) }
let props: [CFString: Any] = [kCGImageDestinationLossyCompressionQuality: quality / 100.0]
CGImageDestinationAddImage(dest, outImg, props as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("\(w) \(h)")
