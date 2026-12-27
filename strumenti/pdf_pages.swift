// Converte le pagine di un PDF in immagini JPEG (una per pagina), per il visore del sito.
// Uso: swift strumenti/pdf_pages.swift <input.pdf> <cartella_output> [altezza_px] [qualità 0-1]
// Output: 01.jpg, 02.jpg, … (numerazione a due cifre, ordine del PDF)

import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else {
    print("Uso: swift pdf_pages.swift <input.pdf> <cartella_output> [altezza_px] [qualità]")
    exit(1)
}
let pdfPath = args[1]
let outDir = URL(fileURLWithPath: args[2], isDirectory: true)
let targetH = args.count > 3 ? (Double(args[3]) ?? 1800) : 1800
let quality = args.count > 4 ? (Double(args[4]) ?? 0.90) : 0.90

guard let doc = CGPDFDocument(URL(fileURLWithPath: pdfPath) as CFURL) else {
    print("Impossibile aprire il PDF: \(pdfPath)")
    exit(1)
}
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

let cs = CGColorSpaceCreateDeviceRGB()
for i in 1...doc.numberOfPages {
    guard let page = doc.page(at: i) else { continue }
    let box = page.getBoxRect(.mediaBox)
    let scale = targetH / box.height
    let w = Int((box.width * scale).rounded())
    let h = Int(targetH)
    guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                              space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { continue }
    ctx.setFillColor(red: 1, green: 1, blue: 1, alpha: 1)
    ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.interpolationQuality = .high
    ctx.scaleBy(x: scale, y: scale)
    ctx.translateBy(x: -box.minX, y: -box.minY)
    ctx.drawPDFPage(page)
    guard let img = ctx.makeImage() else { continue }
    let name = String(format: "%02d.jpg", i)
    let url = outDir.appendingPathComponent(name)
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { continue }
    CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
    CGImageDestinationFinalize(dest)
}
print("Fatte \(doc.numberOfPages) pagine (\(Int(targetH))px di altezza) in \(outDir.path)")
