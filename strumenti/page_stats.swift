// Statistiche di luminosità delle pagine del libretto (per capire quali sono "pagine bianche").
// Uso: swift strumenti/page_stats.swift <file1> [file2 …]
// Output: una riga per file → "<file>\t<media 0-255>\t<quota pixel quasi bianchi 0-1>"

import Foundation
import CoreGraphics
import ImageIO

let args = Array(CommandLine.arguments.dropFirst())
let cs = CGColorSpaceCreateDeviceRGB()
for path in args {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
        print("\(path)\t-1\t0")
        continue
    }
    // riduce a ~160px di larghezza per leggere in fretta
    let w = 160
    let h = max(1, Int(Double(img.height) * Double(w) / Double(img.width)))
    guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                              space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
        print("\(path)\t-1\t0"); continue
    }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    guard let data = ctx.data else { print("\(path)\t-1\t0"); continue }
    let buf = data.bindMemory(to: UInt8.self, capacity: w * h * 4)
    var sum = 0.0
    var white = 0
    for i in 0..<(w * h) {
        let r = Double(buf[i * 4]), g = Double(buf[i * 4 + 1]), b = Double(buf[i * 4 + 2])
        let l = 0.2126 * r + 0.7152 * g + 0.0722 * b
        sum += l
        if l >= 240 { white += 1 }
    }
    let mean = sum / Double(w * h)
    let frac = Double(white) / Double(w * h)
    print("\(path)\t\(String(format: "%.1f", mean))\t\(String(format: "%.3f", frac))")
}
