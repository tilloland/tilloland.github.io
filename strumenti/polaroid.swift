// Ritaglia una polaroid scannerizzata: toglie lo sfondo chiaro del piano di scansione
// (riempimento dal bordo, luminanza >= 236) e salva un PNG con trasparenza.
// Uso: polaroid-cutout <input> <output.png> <maxDim>
// Stampa "larghezza altezza" dell'immagine prodotta.

import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 4, let maxDim = Int(args[3]) else {
    FileHandle.standardError.write("usage: polaroid-cutout <input> <output.png> <maxDim>\n".data(using: .utf8)!)
    exit(2)
}
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])

guard let src = CGImageSourceCreateWithURL(inURL as CFURL, nil) else { exit(1) }
let opts: [CFString: Any] = [
    kCGImageSourceCreateThumbnailFromImageAlways: true,
    kCGImageSourceThumbnailMaxPixelSize: maxDim,
    kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceShouldCacheImmediately: true
]
guard let img = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { exit(1) }
let w = img.width, h = img.height
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
guard let ctx = CGContext(
    data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
    space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else { exit(1) }
ctx.interpolationQuality = .high
ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
guard let data = ctx.data else { exit(1) }
let buf = data.bindMemory(to: UInt8.self, capacity: w * h * 4)
let bpr = ctx.bytesPerRow

func lum(_ x: Int, _ y: Int) -> Int {
    let i = y * bpr + x * 4
    return (Int(buf[i]) * 3 + Int(buf[i + 1]) * 6 + Int(buf[i + 2])) / 10
}
let thr = 236
// maschera dello sfondo (1 = sfondo da togliere)
var bg = [Bool](repeating: false, count: w * h)
var queue = [Int]()
queue.reserveCapacity(w * h / 2)
func tryPush(_ x: Int, _ y: Int) {
    let p = y * w + x
    if bg[p] { return }
    if lum(x, y) >= thr {
        bg[p] = true
        queue.append(p)
    }
}
for x in 0..<w { tryPush(x, 0); tryPush(x, h - 1) }
for y in 0..<h { tryPush(0, y); tryPush(w - 1, y) }
var head = 0
while head < queue.count {
    let p = queue[head]; head += 1
    let x = p % w, y = p / w
    if x > 0 { tryPush(x - 1, y) }
    if x < w - 1 { tryPush(x + 1, y) }
    if y > 0 { tryPush(x, y - 1) }
    if y < h - 1 { tryPush(x, y + 1) }
}
// tiene solo la componente opaca più grande (la polaroid): eventuali puntini o residui di
// sfondo staccati vengono tolti anche loro
var seen = [Bool](repeating: false, count: w * h)
var best: [Int] = []
var comp: [Int] = []
for start in 0..<(w * h) where !bg[start] && !seen[start] {
    comp.removeAll(keepingCapacity: true)
    seen[start] = true
    comp.append(start)
    var h2 = 0
    while h2 < comp.count {
        let p = comp[h2]; h2 += 1
        let x = p % w, y = p / w
        if x > 0 { let q = p - 1; if !bg[q] && !seen[q] { seen[q] = true; comp.append(q) } }
        if x < w - 1 { let q = p + 1; if !bg[q] && !seen[q] { seen[q] = true; comp.append(q) } }
        if y > 0 { let q = p - w; if !bg[q] && !seen[q] { seen[q] = true; comp.append(q) } }
        if y < h - 1 { let q = p + w; if !bg[q] && !seen[q] { seen[q] = true; comp.append(q) } }
    }
    if comp.count > best.count { best = comp }
}
for p in 0..<(w * h) { bg[p] = true }
for p in best { bg[p] = false }
// 28/12: "illuminale leggermente, perché sono un po' verdine": la carta delle scansioni è
// grigio-verdina (circa RGB 225 230 224) → si alza un po' la luminosità e si toglie la
// dominante verde (guadagni per canale + piccolo sollevamento). Solo sulla polaroid (dopo
// aver tolto lo sfondo: prima della maschera la luminosità più alta mangerebbe i bordi).
let rGain = 1.055, gGain = 1.025, bGain = 1.055, lift = 2.0
func adj(_ v: UInt8, _ gain: Double) -> UInt8 {
    return UInt8(max(0, min(255, (Double(v) * gain + lift).rounded())))
}
for p in best {
    let i = (p / w) * bpr + (p % w) * 4
    buf[i] = adj(buf[i], rGain)
    buf[i + 1] = adj(buf[i + 1], gGain)
    buf[i + 2] = adj(buf[i + 2], bGain)
}
// applica la trasparenza (i pixel sono premultiplied: azzerarli tutti e 4)
for p in 0..<(w * h) where bg[p] {
    let i = (p / w) * bpr + (p % w) * 4
    buf[i] = 0; buf[i + 1] = 0; buf[i + 2] = 0; buf[i + 3] = 0
}
guard let outImg = ctx.makeImage() else { exit(1) }
try? FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
guard let dest = CGImageDestinationCreateWithURL(outURL as CFURL, UTType.png.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, outImg, nil)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("\(w) \(h)")
