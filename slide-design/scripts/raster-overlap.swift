import CoreGraphics
import Foundation
import ImageIO
import Vision

struct Ink {
    let red: Int
    let green: Int
    let blue: Int

    func distance(to other: Ink) -> Int {
        let dr = red - other.red
        let dg = green - other.green
        let db = blue - other.blue
        return dr * dr + dg * dg + db * db
    }
}

struct TextRun {
    let text: String
    let box: CGRect
}

struct Finding: Encodable {
    let left: String
    let right: String
}

struct Scan: Encodable {
    let file: String
    let findings: [Finding]
    let error: String?
}

enum ScanError: Error {
    case unreadableImage
}

func recognize(_ image: CGImage) throws -> [TextRun] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    let supported = try request.supportedRecognitionLanguages()
    let languages = ["ja-JP", "en-US"].filter(supported.contains)
    if !languages.isEmpty { request.recognitionLanguages = languages }
    request.usesLanguageCorrection = true
    try VNImageRequestHandler(cgImage: image).perform([request])
    return (request.results ?? []).compactMap { observation in
        guard let result = observation.topCandidates(1).first,
              result.confidence >= 0.40,
              result.string.filter({ $0.isLetter || $0.isNumber }).count >= 2 else { return nil }
        return TextRun(text: result.string, box: observation.boundingBox)
    }
}

func inkLayers(_ image: CGImage) throws -> [CGImage] {
    let scale = min(1, 1600.0 / Double(max(image.width, image.height)))
    let width = max(1, Int(Double(image.width) * scale))
    let height = max(1, Int(Double(image.height) * scale))
    guard let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                                  bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
          let buffer = context.data?.assumingMemoryBound(to: UInt8.self) else { throw ScanError.unreadableImage }
    context.setFillColor(gray: 1, alpha: 1)
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))

    let pixelCount = width * height
    var counts = [Int](repeating: 0, count: 512)
    var colors = [Ink](repeating: Ink(red: 0, green: 0, blue: 0), count: 512)
    for i in stride(from: 0, to: pixelCount * 4, by: 4) {
        let (r, g, b) = (Int(buffer[i]), Int(buffer[i + 1]), Int(buffer[i + 2]))
        let bin = ((r >> 5) * 8 + (g >> 5)) * 8 + (b >> 5)
        counts[bin] += 1
        colors[bin] = Ink(red: r, green: g, blue: b)
    }
    let ranked = counts.indices.sorted { counts[$0] > counts[$1] }
    let background = colors[ranked[0]]
    func sameInk(_ a: Ink, _ b: Ink) -> Bool {
        let dot = (a.red - background.red) * (b.red - background.red)
                + (a.green - background.green) * (b.green - background.green)
                + (a.blue - background.blue) * (b.blue - background.blue)
        let lengths = sqrt(Double(a.distance(to: background)) * Double(b.distance(to: background)))
        return a.distance(to: b) < 85 * 85 || Double(dot) > 0.985 * lengths
    }
    var inks: [Ink] = []
    for bin in ranked.dropFirst() {
        let color = colors[bin]
        guard counts[bin] >= max(18, pixelCount / 6000),
              color.distance(to: background) >= 80 * 80,
              inks.allSatisfy({ !sameInk($0, color) }) else { continue }
        inks.append(color)
        if inks.count == 5 { break }
    }
    guard inks.count >= 2 else { return [] }

    return inks.compactMap { ink in
        var gray = [UInt8](repeating: 255, count: pixelCount)
        for i in 0..<pixelCount {
            let offset = i * 4
            let color = Ink(red: Int(buffer[offset]), green: Int(buffer[offset + 1]), blue: Int(buffer[offset + 2]))
            let distance = color.distance(to: ink)
            if distance < 72 * 72 { gray[i] = UInt8(distance * 200 / (72 * 72)) }
        }
        guard let provider = CGDataProvider(data: Data(gray) as CFData) else { return nil }
        return CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 8,
                       bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(),
                       bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.none.rawValue),
                       provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    }
}

func scan(_ path: String) throws -> [Finding] {
    guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else { throw ScanError.unreadableImage }
    let original = try recognize(image)
    let layers = try inkLayers(image).map(recognize)
    var findings: [Finding] = []
    var seen: Set<String> = []
    func compare(_ left: TextRun, _ right: TextRun) {
        let overlap = left.box.intersection(right.box)
        guard !overlap.isNull, overlap.width >= 0.005, overlap.height >= 0.008,
              overlap.width * overlap.height >= min(left.box.width * left.box.height, right.box.width * right.box.height) * 0.10 else { return }
        let labels = [left.text, right.text].map { $0.lowercased().filter { $0.isLetter || $0.isNumber } }
        guard labels[0] != labels[1], seen.insert(labels.sorted().joined(separator: "\u{0}")).inserted else { return }
        findings.append(Finding(left: left.text, right: right.text))
    }
    for (index, left) in original.enumerated() {
        for right in original.dropFirst(index + 1) { compare(left, right) }
    }
    for (index, layer) in layers.enumerated() {
        for other in layers.dropFirst(index + 1) {
            for left in layer { for right in other { compare(left, right) } }
        }
    }
    return findings
}

let results = CommandLine.arguments.dropFirst().map { path in
    do { return Scan(file: path, findings: try scan(path), error: nil) }
    catch { return Scan(file: path, findings: [], error: String(describing: error)) }
}
let json = try JSONEncoder().encode(results)
FileHandle.standardOutput.write(json)
