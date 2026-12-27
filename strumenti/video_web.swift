// video_web.swift — converte un video in MP4 per il web (H.264 + AAC, faststart) e ne
// estrae il poster (primo fotogramma utile in JPG).
//
// Uso: video-web <src> <dst.mp4> [maxWidth=1920] [maxHeight=1080] [videoKbps=3500]
//                [audioKbps=128] [posterDst] [posterTimeSec=1.0] [padW=0] [padH=0]
// - audioKbps = 0 → niente traccia audio (video muto)
// - padW × padH > 0 → il video viene centrato su una tela di quel formato (es. 624×832 = 3:4),
//   con bordi bianchi (il poster ha la stessa tela)
// Stampa su stdout: "<larghezza> <altezza> <durataSecondi>"
//
// Compilato da strumenti/build_assets.py in strumenti/bin/video-web.

import AVFoundation
import AppKit
import CoreGraphics
import CoreMedia
import CoreVideo
import Foundation

func fail(_ msg: String) -> Never {
  FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
  exit(1)
}

let args = CommandLine.arguments
guard args.count >= 3 else {
  fail("uso: video-web <src> <dst> [maxW] [maxH] [videoKbps] [audioKbps] [posterDst] [posterTime]")
}
let srcURL = URL(fileURLWithPath: args[1])
let dstURL = URL(fileURLWithPath: args[2])
let maxW = args.count > 3 ? (Int(args[3]) ?? 1920) : 1920
let maxH = args.count > 4 ? (Int(args[4]) ?? 1080) : 1080
let videoKbps = args.count > 5 ? (Int(args[5]) ?? 3500) : 3500
let audioKbps = args.count > 6 ? (Int(args[6]) ?? 128) : 128
let posterDst: String? = (args.count > 7 && !args[7].isEmpty) ? args[7] : nil
let posterTime = args.count > 8 ? (Double(args[8]) ?? 1.0) : 1.0
let padW = args.count > 9 ? (Int(args[9]) ?? 0) : 0
let padH = args.count > 10 ? (Int(args[10]) ?? 0) : 0
let hasPad = padW > 0 && padH > 0

let asset = AVURLAsset(url: srcURL)
let sem = DispatchSemaphore(value: 0)

Task {
  do {
    let duration = try await asset.load(.duration)
    let seconds = CMTimeGetSeconds(duration)
    let videoTracks = try await asset.loadTracks(withMediaType: .video)
    guard let vtrack = videoTracks.first else { fail("nessuna traccia video in \(srcURL.path)") }
    let natSize = try await vtrack.load(.naturalSize)
    let transform = try await vtrack.load(.preferredTransform)
    let fps = try await vtrack.load(.nominalFrameRate)
    let rect = CGRect(origin: .zero, size: natSize).applying(transform)
    let dispW = max(1, abs(rect.width))
    let dispH = max(1, abs(rect.height))

    // dimensione di uscita: se c'è una tela (padW × padH) il video resta nelle sue proporzioni
    // e viene centrato sulla tela (bordi bianchi); altrimenti stesso rapporto, non oltre
    // maxW × maxH, lati pari
    var outW: Int
    var outH: Int
    var videoW: CGFloat
    var videoH: CGFloat
    var offX: CGFloat = 0
    var offY: CGFloat = 0
    if hasPad {
      outW = max(2, (padW / 2) * 2)
      outH = max(2, (padH / 2) * 2)
      let fit = min(CGFloat(outW) / dispW, CGFloat(outH) / dispH)
      videoW = dispW * fit
      videoH = dispH * fit
      offX = (CGFloat(outW) - videoW) / 2
      offY = (CGFloat(outH) - videoH) / 2
    } else {
      let scale = min(1.0, min(CGFloat(maxW) / dispW, CGFloat(maxH) / dispH))
      outW = max(2, Int((dispW * scale).rounded() / 2) * 2)
      outH = max(2, Int((dispH * scale).rounded() / 2) * 2)
      videoW = CGFloat(outW)
      videoH = CGFloat(outH)
    }

    // poster (fotogramma a posterTime; con la tela, stesso formato e bordi bianchi)
    if let posterDst = posterDst {
      let gen = AVAssetImageGenerator(asset: asset)
      gen.appliesPreferredTrackTransform = true
      gen.requestedTimeToleranceBefore = CMTime(seconds: 0.4, preferredTimescale: 600)
      gen.requestedTimeToleranceAfter = CMTime(seconds: 0.4, preferredTimescale: 600)
      let tSec = min(max(0.0, posterTime), max(0.0, seconds - 0.15))
      let img = try gen.copyCGImage(at: CMTime(seconds: tSec, preferredTimescale: 600), actualTime: nil)
      let cs = CGColorSpace(name: CGColorSpace.sRGB)!
      let baseW = hasPad ? CGFloat(outW) : CGFloat(img.width)
      let baseH = hasPad ? CGFloat(outH) : CGFloat(img.height)
      let pscale = min(1.0, 1440.0 / CGFloat(max(baseW, 1)))
      let pw = max(1, Int(baseW * pscale))
      let ph = max(1, Int(baseH * pscale))
      let ctx = CGContext(data: nil, width: pw, height: ph, bitsPerComponent: 8, bytesPerRow: 0,
                          space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
      ctx.interpolationQuality = .high
      if hasPad {
        ctx.setFillColor(CGColor(colorSpace: cs, components: [1, 1, 1, 1])!)
        ctx.fill(CGRect(x: 0, y: 0, width: pw, height: ph))
        let fit = min(CGFloat(pw) / CGFloat(img.width), CGFloat(ph) / CGFloat(img.height))
        let dw = CGFloat(img.width) * fit
        let dh = CGFloat(img.height) * fit
        ctx.draw(img, in: CGRect(x: (CGFloat(pw) - dw) / 2, y: (CGFloat(ph) - dh) / 2, width: dw, height: dh))
      } else {
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: pw, height: ph))
      }
      let outImg = ctx.makeImage()!
      let rep = NSBitmapImageRep(cgImage: outImg)
      let data = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.82])!
      let pp = URL(fileURLWithPath: posterDst)
      try FileManager.default.createDirectory(at: pp.deletingLastPathComponent(), withIntermediateDirectories: true)
      try data.write(to: pp)
    }

    if FileManager.default.fileExists(atPath: dstURL.path) {
      try FileManager.default.removeItem(at: dstURL)
    }
    try FileManager.default.createDirectory(at: dstURL.deletingLastPathComponent(), withIntermediateDirectories: true)

    // composizione video: applica la rotazione, scala il video a videoW × videoH e lo centra
    // su outW × outH (se c'è la tela, il fondo è bianco)
    let composition = AVMutableVideoComposition()
    composition.renderSize = CGSize(width: outW, height: outH)
    let outFps = max(1.0, fps.rounded())
    composition.frameDuration = CMTime(value: 1, timescale: CMTimeScale(outFps))
    let inst = AVMutableVideoCompositionInstruction()
    inst.timeRange = CMTimeRange(start: .zero, duration: duration)
    if hasPad {
      // fondo bianco attorno al video (bordi della tela)
      let cs = CGColorSpace(name: CGColorSpace.sRGB)!
      inst.backgroundColor = CGColor(colorSpace: cs, components: [1, 1, 1, 1])!
    }
    let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: vtrack)
    var vt = transform.concatenating(CGAffineTransform(translationX: -rect.minX, y: -rect.minY))
    vt = vt.concatenating(CGAffineTransform(scaleX: videoW / dispW, y: videoH / dispH))
    vt = vt.concatenating(CGAffineTransform(translationX: offX, y: offY))
    layer.setTransform(vt, at: .zero)
    inst.layerInstructions = [layer]
    composition.instructions = [inst]

    let reader = try AVAssetReader(asset: asset)
    let vOut = AVAssetReaderVideoCompositionOutput(videoTracks: [vtrack], videoSettings: [
      kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange),
    ])
    vOut.videoComposition = composition
    vOut.alwaysCopiesSampleData = false
    reader.add(vOut)

    let audioTracks = try await asset.loadTracks(withMediaType: .audio)
    var aOut: AVAssetReaderTrackOutput? = nil
    if audioKbps > 0, let atrack = audioTracks.first {
      let aSettings: [String: Any] = [
        AVFormatIDKey: kAudioFormatLinearPCM,
        AVLinearPCMBitDepthKey: 16,
        AVLinearPCMIsFloatKey: false,
        AVLinearPCMIsBigEndianKey: false,
        AVLinearPCMIsNonInterleaved: false,
        AVSampleRateKey: 48000,
        AVNumberOfChannelsKey: 2,
      ]
      let o = AVAssetReaderTrackOutput(track: atrack, outputSettings: aSettings)
      o.alwaysCopiesSampleData = false
      reader.add(o)
      aOut = o
    }

    let writer = try AVAssetWriter(outputURL: dstURL, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true  // faststart: moov all'inizio
    let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: outW,
      AVVideoHeightKey: outH,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: videoKbps * 1000,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: Int(outFps) * 2,
      ],
    ])
    vIn.expectsMediaDataInRealTime = false
    writer.add(vIn)

    var aIn: AVAssetWriterInput? = nil
    if aOut != nil {
      let ai = AVAssetWriterInput(mediaType: .audio, outputSettings: [
        AVFormatIDKey: kAudioFormatMPEG4AAC,
        AVSampleRateKey: 48000,
        AVNumberOfChannelsKey: 2,
        AVEncoderBitRateKey: audioKbps * 1000,
      ])
      ai.expectsMediaDataInRealTime = false
      writer.add(ai)
      aIn = ai
    }

    guard reader.startReading() else { fail("reader: \(String(describing: reader.error))") }
    guard writer.startWriting() else { fail("writer: \(String(describing: writer.error))") }
    writer.startSession(atSourceTime: .zero)

    let queue = DispatchQueue(label: "video-web")
    let group = DispatchGroup()
    let lock = NSLock()
    var failed = false

    func pump(_ input: AVAssetWriterInput, _ output: AVAssetReaderOutput) {
      group.enter()
      input.requestMediaDataWhenReady(on: queue) {
        while input.isReadyForMoreMediaData {
          if let sb = output.copyNextSampleBuffer() {
            if !input.append(sb) {
              lock.lock(); failed = true; lock.unlock()
              reader.cancelReading()
              input.markAsFinished()
              group.leave()
              return
            }
          } else {
            input.markAsFinished()
            group.leave()
            return
          }
        }
      }
    }
    pump(vIn, vOut)
    if let ai = aIn, let ao = aOut { pump(ai, ao) }

    group.wait()
    if failed || reader.status == .failed || writer.status == .failed {
      fail("conversione fallita: reader=\(String(describing: reader.error)) writer=\(String(describing: writer.error))")
    }
    writer.finishWriting {
      if writer.status == .completed {
        print("\(outW) \(outH) \(String(format: "%.2f", seconds))")
        sem.signal()
      } else {
        fail("finishWriting: \(String(describing: writer.error))")
      }
    }
  } catch {
    fail("errore: \(error)")
  }
}
sem.wait()
