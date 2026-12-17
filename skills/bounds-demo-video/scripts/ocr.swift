// Read a stream of BMP frames from ffmpeg. Never print recognized text or search terms.
import Foundation
import Vision
import CoreML

let file = CommandLine.arguments[1]
let fps = Double(CommandLine.arguments[2])!
let input = FileHandle.standardInput
var matches = 0
var frames = 0

func fail(_ reason: String) -> Never {
    FileHandle.standardError.write(Data("OCR failed for \(file): \(reason)\n".utf8))
    exit(2)
}

func nextFrame() -> Data? {
    // ffmpeg writes the little-endian byte count at offset 2 in each BMP header.
    var frame = input.readData(ofLength: 6)
    if frame.isEmpty { return nil }
    guard frame.count == 6, frame.starts(with: [0x42, 0x4d]) else { fail("invalid header") }
    let size = frame.dropFirst(2).reversed().reduce(0) { ($0 << 8) | Int($1) }
    guard size > 6 else { fail("invalid size") }
    frame.append(input.readData(ofLength: size - 6))
    guard frame.count == size else { fail("truncated frame") }
    return frame
}

var terms: [String] = []
if let path = ProcessInfo.processInfo.environment["TERMS_FILE"] {
    guard let contents = try? String(contentsOfFile: path, encoding: .utf8) else { fail("unreadable terms file") }
    terms = contents.components(separatedBy: .newlines).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    if terms.isEmpty { fail("empty terms file") }
}
while let data = nextFrame() {
    autoreleasepool {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .fast
        if #available(macOS 14.0, *) {
            for device in MLModel.availableComputeDevices {
                if case .cpu = device { request.setComputeDevice(device, for: .main) }
            }
        }
        request.usesLanguageCorrection = false
        do {
            try VNImageRequestHandler(data: data).perform([request])
        } catch {
            fail("Vision error \((error as NSError).code)")
        }
        let text = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ")
        if text.range(of: #"\S+\s*@\s*\S+\.\S+"#, options: .regularExpression) != nil ||
            terms.contains(where: { text.localizedCaseInsensitiveContains($0) }) {
            print("Possible private text in \(file) near \(Double(frames) / fps)s")
            matches += 1
        }
        frames += 1
    }
}
guard frames > 0 else { fail("no frames") }
print("\(file): \(frames) samples, \(matches) flagged")
exit(matches == 0 ? 0 : 1)
