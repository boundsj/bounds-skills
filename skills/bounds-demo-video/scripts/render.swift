import AVFoundation
import CoreGraphics
import CoreImage
import CoreText
import Foundation

// MARK: - Manifest Schema

struct DemoPlan: Decodable {
    let input: String
    let output: String?
    let width: Int?
    let height: Int?
    let fps: Double?
    let fadeIn: Double?
    let fadeOut: Double?
    let clips: [ClipSpec]
    let camera: [CameraKeyframe]?
    let highlights: [HighlightSpec]?
    let captions: [CaptionSpec]?
    let fontSize: Double?
    let keycapFontSize: Double?
}

struct ClipSpec: Decodable {
    let srcStart: Double
    let srcEnd: Double
    let speed: Double?
    let dissolve: Double?
}

struct CameraKeyframe: Decodable {
    let t: Double
    let cx: Double
    let cy: Double
    let zoom: Double
}

struct HighlightSpec: Decodable {
    let tStart: Double
    let tEnd: Double
    let fade: Double?
    let x: Double
    let y: Double
    let w: Double
    let h: Double
    let cornerRadius: Double?
    let color: String?
}

struct CaptionSpec: Decodable {
    let tStart: Double
    let tEnd: Double
    let keycap: String?
    let text: String
    let corner: String?
}

// MARK: - Math & Color Helpers

func clamp(_ x: Double, _ lo: Double, _ hi: Double) -> Double {
    min(max(x, lo), hi)
}

func lerp(_ a: Double, _ b: Double, _ t: Double) -> Double {
    a + (b - a) * t
}

func smootherstep(_ t: Double) -> Double {
    let x = clamp(t, 0.0, 1.0)
    return x * x * x * (x * (x * 6.0 - 15.0) + 10.0)
}

func evenInt(_ v: Double) -> Int {
    max(2, (Int(round(v)) / 2) * 2)
}

func parseHexColor(_ hex: String?) -> (CGFloat, CGFloat, CGFloat) {
    guard var s = hex?.trimmingCharacters(in: .whitespacesAndNewlines), !s.isEmpty else {
        return (0.45, 0.68, 1.0)
    }
    if s.hasPrefix("#") { s.removeFirst() }
    guard s.count == 6, let val = UInt32(s, radix: 16) else {
        return (0.45, 0.68, 1.0)
    }
    let r = CGFloat((val >> 16) & 0xFF) / 255.0
    let g = CGFloat((val >> 8) & 0xFF) / 255.0
    let b = CGFloat(val & 0xFF) / 255.0
    return (r, g, b)
}

// MARK: - Streaming Segment Frame Reader

final class SegmentReader {
    var reader: AVAssetReader?
    var output: AVAssetReaderTrackOutput?
    var currentImage: CGImage?
    var currentPTS: Double = -1.0
    var nextImage: CGImage?
    var nextPTS: Double = -1.0
    var finished = false
    let ciContext = CIContext(options: [.useSoftwareRenderer: false])

    init(asset: AVURLAsset, track: AVAssetTrack, startTime: Double, endTime: Double) throws {
        let r = try AVAssetReader(asset: asset)
        let start = CMTime(seconds: max(0.0, startTime - 0.15), preferredTimescale: 600)
        let dur = CMTime(seconds: max(0.1, (endTime - startTime) + 0.5), preferredTimescale: 600)
        r.timeRange = CMTimeRange(start: start, duration: dur)
        let settings: [String: Any] = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
        ]
        let o = AVAssetReaderTrackOutput(track: track, outputSettings: settings)
        r.add(o)
        r.startReading()
        self.reader = r
        self.output = o
        advanceOne()
    }

    private func decode(_ sample: CMSampleBuffer) -> (CGImage, Double)? {
        guard let pb = CMSampleBufferGetImageBuffer(sample) else { return nil }
        let pts = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        let ci = CIImage(cvPixelBuffer: pb)
        guard let cg = ciContext.createCGImage(ci, from: ci.extent) else { return nil }
        return (cg, pts)
    }

    private func advanceOne() {
        guard !finished, let o = output else { return }
        if let sample = o.copyNextSampleBuffer(), let (cg, pts) = decode(sample) {
            currentImage = nextImage ?? cg
            currentPTS = nextImage != nil ? nextPTS : pts
            nextImage = cg
            nextPTS = pts
        } else {
            if nextImage != nil {
                currentImage = nextImage
                currentPTS = nextPTS
            }
            finished = true
        }
    }

    func frame(at srcTime: Double) -> CGImage? {
        while !finished && nextPTS < srcTime {
            advanceOne()
        }
        if let nImg = nextImage, abs(nextPTS - srcTime) < abs(currentPTS - srcTime) {
            return nImg
        }
        return currentImage ?? nextImage
    }

    func close() {
        reader?.cancelReading()
        reader = nil
        output = nil
        currentImage = nil
        nextImage = nil
    }
}

// MARK: - Typography & Drawing

func loadFont(paths: [String], fallback: String, size: CGFloat) -> CTFont {
    for path in paths {
        if FileManager.default.fileExists(atPath: path) {
            let url = URL(fileURLWithPath: path) as CFURL
            if let descs = CTFontManagerCreateFontDescriptorsFromURL(url) as? [CTFontDescriptor],
               let desc = descs.first {
                return CTFontCreateWithFontDescriptor(desc, size, nil)
            }
        }
    }
    return CTFontCreateWithName(fallback as CFString, size, nil)
}

func drawRoundedRect(_ ctx: CGContext, rect: CGRect, radius: CGFloat) {
    let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    ctx.addPath(path)
}

func drawCameraFrame(
    _ ctx: CGContext,
    image: CGImage,
    outW: Int,
    outH: Int,
    cx: Double,
    cy: Double,
    zoom: Double,
    alpha: CGFloat
) {
    let w = Double(outW)
    let h = Double(outH)
    let vw = 1.0 / zoom
    let vh = 1.0 / zoom
    let clampedCX = clamp(cx, vw / 2.0, 1.0 - vw / 2.0)
    let clampedCY = clamp(cy, vh / 2.0, 1.0 - vh / 2.0)

    let drawW = w * zoom
    let drawH = h * zoom
    let drawX = -(clampedCX - vw / 2.0) * drawW
    let drawYTopDown = -(clampedCY - vh / 2.0) * drawH
    let drawYCG = h - drawYTopDown - drawH

    ctx.saveGState()
    ctx.setAlpha(alpha)
    ctx.interpolationQuality = .high
    ctx.draw(image, in: CGRect(x: drawX, y: drawYCG, width: drawW, height: drawH))
    ctx.restoreGState()
}

func sourceToCanvasRect(
    nx: Double, ny: Double, nw: Double, nh: Double,
    outW: Int, outH: Int,
    cx: Double, cy: Double, zoom: Double
) -> CGRect {
    let w = Double(outW)
    let h = Double(outH)
    let vw = 1.0 / zoom
    let vh = 1.0 / zoom
    let clampedCX = clamp(cx, vw / 2.0, 1.0 - vw / 2.0)
    let clampedCY = clamp(cy, vh / 2.0, 1.0 - vh / 2.0)

    let rx = (nx - (clampedCX - vw / 2.0)) * zoom * w
    let ryTop = (ny - (clampedCY - vh / 2.0)) * zoom * h
    let rw = nw * zoom * w
    let rh = nh * zoom * h
    let ryCG = h - ryTop - rh
    return CGRect(x: rx, y: ryCG, width: rw, height: rh)
}

func drawHighlight(
    _ ctx: CGContext,
    box: HighlightSpec,
    t: Double,
    outW: Int,
    outH: Int,
    cx: Double,
    cy: Double,
    zoom: Double
) {
    guard t >= box.tStart && t <= box.tEnd else { return }
    let fade = max(0.01, box.fade ?? 0.25)
    let fadeIn = smootherstep((t - box.tStart) / fade)
    let fadeOut = smootherstep((box.tEnd - t) / fade)
    let alpha = CGFloat(min(fadeIn, fadeOut))
    if alpha <= 0.001 { return }

    let (r, g, b) = parseHexColor(box.color)
    let rect = sourceToCanvasRect(
        nx: box.x, ny: box.y, nw: box.w, nh: box.h,
        outW: outW, outH: outH, cx: cx, cy: cy, zoom: zoom
    )
    let rad = CGFloat((box.cornerRadius ?? 8.0) * zoom)

    ctx.saveGState()
    ctx.setShadow(
        offset: .zero,
        blur: CGFloat(14.0 * zoom),
        color: CGColor(red: r, green: g, blue: b, alpha: 0.35 * alpha)
    )
    drawRoundedRect(ctx, rect: rect, radius: rad)
    ctx.setStrokeColor(red: r, green: g, blue: b, alpha: 0.65 * alpha)
    ctx.setLineWidth(1.5)
    ctx.strokePath()

    ctx.setShadow(offset: .zero, blur: 0, color: nil)
    drawRoundedRect(ctx, rect: rect, radius: rad)
    ctx.setFillColor(red: r, green: g, blue: b, alpha: 0.06 * alpha)
    ctx.fillPath()
    ctx.restoreGState()
}

func drawCaption(
    _ ctx: CGContext,
    item: CaptionSpec,
    t: Double,
    outW: Int,
    outH: Int,
    thinFont: CTFont,
    keycapFont: CTFont
) {
    guard t >= item.tStart && t <= item.tEnd else { return }
    let fadeDur = 0.26
    let fadeIn = smootherstep((t - item.tStart) / fadeDur)
    let fadeOut = smootherstep((item.tEnd - t) / fadeDur)
    let alpha = CGFloat(min(fadeIn, fadeOut))
    if alpha <= 0.001 { return }

    let yOffset = CGFloat((1.0 - fadeIn) * -6.0)
    let textColor = CGColor(red: 0.94, green: 0.95, blue: 0.98, alpha: 0.92 * alpha)
    let textAttrs: [NSAttributedString.Key: Any] = [
        NSAttributedString.Key(kCTFontAttributeName as String): thinFont,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String): textColor,
        NSAttributedString.Key(kCTKernAttributeName as String): 0.4 as NSNumber
    ]
    let textLine = CTLineCreateWithAttributedString(NSAttributedString(string: item.text, attributes: textAttrs))
    let textBounds = CTLineGetBoundsWithOptions(textLine, [])

    var keycapLine: CTLine? = nil
    var keycapW: CGFloat = 0
    let keycapGap: CGFloat = 14
    if let kc = item.keycap, !kc.isEmpty {
        let kcColor = CGColor(red: 0.96, green: 0.96, blue: 1.0, alpha: 0.95 * alpha)
        let kcAttrs: [NSAttributedString.Key: Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): keycapFont,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): kcColor,
            NSAttributedString.Key(kCTKernAttributeName as String): 0.5 as NSNumber
        ]
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: kc, attributes: kcAttrs))
        let b = CTLineGetBoundsWithOptions(line, [])
        keycapLine = line
        keycapW = b.width + 20
    }

    let padX: CGFloat = 24
    let pillH: CGFloat = 54
    let contentW = (keycapLine != nil ? keycapW + keycapGap : 0) + textBounds.width
    let pillW = contentW + padX * 2

    let marginX: CGFloat = 44
    let marginY: CGFloat = 54
    let corner = (item.corner ?? "top-right").lowercased()
    let pillX: CGFloat
    let pillY: CGFloat

    switch corner {
    case "top-left":
        pillX = marginX
        pillY = CGFloat(outH) - marginY - pillH + yOffset
    case "bottom-left":
        pillX = marginX
        pillY = marginY + yOffset
    case "bottom-right":
        pillX = CGFloat(outW) - marginX - pillW
        pillY = marginY + yOffset
    case "top-center":
        pillX = (CGFloat(outW) - pillW) / 2.0
        pillY = CGFloat(outH) - marginY - pillH + yOffset
    case "bottom-center":
        pillX = (CGFloat(outW) - pillW) / 2.0
        pillY = marginY + yOffset
    default: // top-right
        pillX = CGFloat(outW) - marginX - pillW
        pillY = CGFloat(outH) - marginY - pillH + yOffset
    }

    let pillRect = CGRect(x: pillX, y: pillY, width: pillW, height: pillH)

    ctx.saveGState()
    ctx.setShadow(
        offset: CGSize(width: 0, height: -4),
        blur: 20,
        color: CGColor(red: 0, green: 0, blue: 0, alpha: 0.45 * alpha)
    )
    drawRoundedRect(ctx, rect: pillRect, radius: 14)
    ctx.setFillColor(red: 0.09, green: 0.095, blue: 0.12, alpha: 0.84 * alpha)
    ctx.fillPath()

    ctx.setShadow(offset: .zero, blur: 0, color: nil)
    drawRoundedRect(ctx, rect: pillRect, radius: 14)
    ctx.setStrokeColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.14 * alpha)
    ctx.setLineWidth(1.0)
    ctx.strokePath()

    var curX = pillX + padX
    if let kcLine = keycapLine {
        let kcH: CGFloat = 30
        let kcY = pillY + (pillH - kcH) / 2.0
        let kcRect = CGRect(x: curX, y: kcY, width: keycapW, height: kcH)
        drawRoundedRect(ctx, rect: kcRect, radius: 7)
        ctx.setFillColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.11 * alpha)
        ctx.fillPath()

        drawRoundedRect(ctx, rect: kcRect, radius: 7)
        ctx.setStrokeColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.22 * alpha)
        ctx.setLineWidth(1.0)
        ctx.strokePath()

        let b = CTLineGetBoundsWithOptions(kcLine, [])
        ctx.textMatrix = .identity
        ctx.textPosition = CGPoint(
            x: curX + (keycapW - b.width) / 2.0 - b.origin.x,
            y: kcY + (kcH - b.height) / 2.0 - b.origin.y
        )
        CTLineDraw(kcLine, ctx)
        curX += keycapW + keycapGap
    }

    ctx.textMatrix = .identity
    let textY = pillY + (pillH - textBounds.height) / 2.0 - textBounds.origin.y
    ctx.textPosition = CGPoint(x: curX - textBounds.origin.x, y: textY)
    CTLineDraw(textLine, ctx)
    ctx.restoreGState()
}

// MARK: - CLI Entrypoint

let args = CommandLine.arguments
var infoOnly = false
var planPath: String? = nil

for a in args.dropFirst() {
    if a == "--info" {
        infoOnly = true
    } else if planPath == nil {
        planPath = a
    }
}

guard let manifestPath = planPath else {
    fputs("Usage: render [--info] <plan.json>\n", stderr)
    exit(2)
}

let planData: Data
do {
    planData = try Data(contentsOf: URL(fileURLWithPath: manifestPath))
} catch {
    fputs("Error reading manifest \(manifestPath): \(error)\n", stderr)
    exit(1)
}

let plan: DemoPlan
do {
    plan = try JSONDecoder().decode(DemoPlan.self, from: planData)
} catch {
    fputs("Error decoding manifest JSON: \(error)\n", stderr)
    exit(1)
}

guard !plan.clips.isEmpty else {
    fputs("Error: manifest must contain at least one clip\n", stderr)
    exit(1)
}

// AVURLAsset requires a known media extension; create a temp .mov symlink if missing.
let rawInputURL = URL(fileURLWithPath: plan.input)
let ext = rawInputURL.pathExtension.lowercased()
let knownExts: Set<String> = ["mov", "mp4", "m4v", "qt"]
var tempSymlinkPath: String? = nil
let assetURL: URL

if knownExts.contains(ext) {
    assetURL = rawInputURL
} else {
    let linkPath = "/tmp/bounds-demo-src-\(ProcessInfo.processInfo.processIdentifier).mov"
    try? FileManager.default.removeItem(atPath: linkPath)
    do {
        try FileManager.default.createSymbolicLink(atPath: linkPath, withDestinationPath: plan.input)
        tempSymlinkPath = linkPath
        assetURL = URL(fileURLWithPath: linkPath)
    } catch {
        fputs("Error creating temporary .mov symlink: \(error)\n", stderr)
        exit(1)
    }
}

defer {
    if let link = tempSymlinkPath {
        try? FileManager.default.removeItem(atPath: link)
    }
}

let asset = AVURLAsset(url: assetURL)
guard let videoTrack = asset.tracks(withMediaType: .video).first else {
    fputs("Error: no video track in \(plan.input)\n", stderr)
    exit(1)
}

let natural = videoTrack.naturalSize.applying(videoTrack.preferredTransform)
let srcW = abs(Double(natural.width))
let srcH = abs(Double(natural.height))
let aspect = srcW > 0 && srcH > 0 ? srcW / srcH : 16.0 / 10.0

let outW: Int
let outH: Int
if let w = plan.width, let h = plan.height {
    outW = evenInt(Double(w))
    outH = evenInt(Double(h))
} else if let w = plan.width {
    outW = evenInt(Double(w))
    outH = evenInt(Double(w) / aspect)
} else if let h = plan.height {
    outH = evenInt(Double(h))
    outW = evenInt(Double(h) * aspect)
} else {
    let targetW = min(1920.0, srcW > 0 ? srcW : 1920.0)
    outW = evenInt(targetW)
    outH = evenInt(targetW / aspect)
}

let fps = plan.fps ?? 60.0

struct PlacedClip {
    let srcStart: Double
    let srcEnd: Double
    let speed: Double
    let dissolve: Double
    let outStart: Double
    let outEnd: Double
}

var placed: [PlacedClip] = []
var cursor: Double = 0.0
for (idx, c) in plan.clips.enumerated() {
    let spd = max(0.05, c.speed ?? 1.0)
    let diss = idx == 0 ? 0.0 : max(0.0, c.dissolve ?? 0.0)
    let start = max(0.0, cursor - diss)
    let dur = max(0.05, (c.srcEnd - c.srcStart) / spd)
    let end = start + dur
    placed.append(PlacedClip(srcStart: c.srcStart, srcEnd: c.srcEnd, speed: spd, dissolve: diss, outStart: start, outEnd: end))
    cursor = end
}
let totalDuration = cursor

if infoOnly {
    let outPath = plan.output ?? ""
    print("\(outW) \(outH) \(Int(round(fps))) \(String(format: "%.3f", totalDuration)) \(outPath)")
    exit(0)
}

let cameraKeyframes = (plan.camera ?? []).sorted { $0.t < $1.t }
func sampleCamera(at t: Double) -> (cx: Double, cy: Double, zoom: Double) {
    guard !cameraKeyframes.isEmpty else { return (0.5, 0.5, 1.0) }
    if t <= cameraKeyframes.first!.t {
        let k = cameraKeyframes.first!
        return (k.cx, k.cy, k.zoom)
    }
    if t >= cameraKeyframes.last!.t {
        let k = cameraKeyframes.last!
        return (k.cx, k.cy, k.zoom)
    }
    for i in 0..<(cameraKeyframes.count - 1) {
        let a = cameraKeyframes[i]
        let b = cameraKeyframes[i + 1]
        if t >= a.t && t <= b.t {
            let span = max(1e-6, b.t - a.t)
            let u = smootherstep((t - a.t) / span)
            return (lerp(a.cx, b.cx, u), lerp(a.cy, b.cy, u), lerp(a.zoom, b.zoom, u))
        }
    }
    let k = cameraKeyframes.last!
    return (k.cx, k.cy, k.zoom)
}

let thinFont = loadFont(
    paths: [
        "/Library/Fonts/SF-Pro-Display-Thin.otf",
        "/Library/Fonts/SF-Pro-Text-Thin.otf",
        "/System/Library/Fonts/SFNS.ttf"
    ],
    fallback: "HelveticaNeue-Thin",
    size: CGFloat(plan.fontSize ?? 28.0)
)
let keycapFont = loadFont(
    paths: [
        "/Library/Fonts/SF-Pro-Text-Light.otf",
        "/Library/Fonts/SF-Pro-Display-Light.otf"
    ],
    fallback: "HelveticaNeue-Light",
    size: CGFloat(plan.keycapFontSize ?? 19.0)
)

let highlights = plan.highlights ?? []
let captions = plan.captions ?? []
let fadeIn = max(0.0, plan.fadeIn ?? 0.0)   // Default 0.0 so frame 0 is never black
let fadeOut = max(0.0, plan.fadeOut ?? 0.30)

let totalFrames = Int(ceil(totalDuration * fps))
fputs("Rendering \(totalFrames) frames (\(String(format: "%.2f", totalDuration))s) at \(outW)x\(outH) @ \(Int(round(fps)))fps...\n", stderr)

let colorSpace = CGColorSpaceCreateDeviceRGB()
let bytesPerRow = outW * 4
var buffer = [UInt8](repeating: 0, count: outH * bytesPerRow)

guard let ctx = CGContext(
    data: &buffer,
    width: outW,
    height: outH,
    bitsPerComponent: 8,
    bytesPerRow: bytesPerRow,
    space: colorSpace,
    bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
) else {
    fputs("Error: failed to create CGContext\n", stderr)
    exit(1)
}

var readers: [Int: SegmentReader] = [:]
let stdoutHandle = FileHandle.standardOutput

for frameIdx in 0..<totalFrames {
    let t = Double(frameIdx) / fps
    let cam = sampleCamera(at: t)

    ctx.setFillColor(red: 0.055, green: 0.055, blue: 0.068, alpha: 1.0)
    ctx.fill(CGRect(x: 0, y: 0, width: outW, height: outH))

    var active: [(Int, PlacedClip)] = []
    for (idx, pc) in placed.enumerated() {
        if t >= pc.outStart && t <= pc.outEnd {
            active.append((idx, pc))
        } else if t > pc.outEnd, let r = readers[idx] {
            r.close()
            readers.removeValue(forKey: idx)
        }
    }

    for (idx, pc) in active {
        if readers[idx] == nil {
            do {
                readers[idx] = try SegmentReader(asset: asset, track: videoTrack, startTime: pc.srcStart, endTime: pc.srcEnd)
            } catch {
                fputs("Error opening segment \(idx): \(error)\n", stderr)
                exit(1)
            }
        }
    }

    if active.count == 1 {
        let (idx, pc) = active[0]
        let srcT = pc.srcStart + (t - pc.outStart) * pc.speed
        if let img = readers[idx]?.frame(at: srcT) {
            drawCameraFrame(ctx, image: img, outW: outW, outH: outH, cx: cam.cx, cy: cam.cy, zoom: cam.zoom, alpha: 1.0)
        }
    } else if active.count >= 2 {
        let (idxA, pcA) = active[0]
        let (idxB, pcB) = active[1]
        let srcA = pcA.srcStart + (t - pcA.outStart) * pcA.speed
        let srcB = pcB.srcStart + (t - pcB.outStart) * pcB.speed
        let diss = max(0.01, pcB.dissolve)
        let blend = CGFloat(smootherstep((t - pcB.outStart) / diss))
        if let imgA = readers[idxA]?.frame(at: srcA) {
            drawCameraFrame(ctx, image: imgA, outW: outW, outH: outH, cx: cam.cx, cy: cam.cy, zoom: cam.zoom, alpha: 1.0)
        }
        if let imgB = readers[idxB]?.frame(at: srcB) {
            drawCameraFrame(ctx, image: imgB, outW: outW, outH: outH, cx: cam.cx, cy: cam.cy, zoom: cam.zoom, alpha: blend)
        }
    }

    for h in highlights {
        drawHighlight(ctx, box: h, t: t, outW: outW, outH: outH, cx: cam.cx, cy: cam.cy, zoom: cam.zoom)
    }

    for cap in captions {
        drawCaption(ctx, item: cap, t: t, outW: outW, outH: outH, thinFont: thinFont, keycapFont: keycapFont)
    }

    if fadeIn > 0.0 && t < fadeIn {
        let a = CGFloat(1.0 - smootherstep(t / fadeIn))
        ctx.setFillColor(red: 0.04, green: 0.04, blue: 0.05, alpha: a)
        ctx.fill(CGRect(x: 0, y: 0, width: outW, height: outH))
    }
    if fadeOut > 0.0 && t > totalDuration - fadeOut {
        let a = CGFloat(smootherstep((t - (totalDuration - fadeOut)) / fadeOut))
        ctx.setFillColor(red: 0.04, green: 0.04, blue: 0.05, alpha: a)
        ctx.fill(CGRect(x: 0, y: 0, width: outW, height: outH))
    }

    buffer.withUnsafeBytes { rawBuf in
        stdoutHandle.write(Data(bytesNoCopy: UnsafeMutableRawPointer(mutating: rawBuf.baseAddress!), count: rawBuf.count, deallocator: .none))
    }

    if frameIdx % 120 == 0 {
        fputs("  frame \(frameIdx)/\(totalFrames)\n", stderr)
    }
}

for (_, r) in readers { r.close() }
fputs("Done.\n", stderr)
