// Textly on-device OCR for iOS, using Apple Vision (VNRecognizeTextRequest).
// Created by Jeeson Augustine · co-authored with Claude (Anthropic).
import ExpoModulesCore
import UIKit
import Vision

public class TextlyOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextlyOcr")

    Constants([
      "engine": "apple-vision"
    ])

    // Languages Vision can read on this iOS version (BCP-47 codes, e.g. "en-US", "zh-Hans").
    AsyncFunction("supportedLanguages") { () -> [String] in
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.revision = VNRecognizeTextRequest.currentRevision
      return (try? request.supportedRecognitionLanguages()) ?? []
    }

    // Recognises text in the image at `uri` (file:// URI).
    // `languages`: optional list of Vision language codes, in priority order. Empty = detect automatically.
    AsyncFunction("recognize") { (uri: String, options: [String: Any]) -> [String: Any] in
      let fileURL = uri.hasPrefix("file://") ? URL(string: uri) : URL(fileURLWithPath: uri)
      guard let url = fileURL,
            let data = try? Data(contentsOf: url),
            let image = UIImage(data: data),
            let cgImage = image.cgImage else {
        throw Exception(name: "E_IMAGE", description: "Could not open the image.")
      }

      let languages = (options["languages"] as? [String]) ?? []
      let request = VNRecognizeTextRequest()
      request.revision = VNRecognizeTextRequest.currentRevision
      request.recognitionLevel = .accurate          // the accurate path also reads handwriting
      request.usesLanguageCorrection = (options["languageCorrection"] as? Bool) ?? true
      if languages.isEmpty {
        request.automaticallyDetectsLanguage = true
      } else {
        request.automaticallyDetectsLanguage = false
        request.recognitionLanguages = languages
      }

      let handler = VNImageRequestHandler(
        cgImage: cgImage,
        orientation: CGImagePropertyOrientation(image.imageOrientation),
        options: [:]
      )
      try handler.perform([request])

      var lines: [[String: Any]] = []
      for observation in request.results ?? [] {
        guard let candidate = observation.topCandidates(1).first else { continue }
        // Vision boxes are normalised with origin bottom-left; convert to top-left.
        let box = observation.boundingBox
        lines.append([
          "text": candidate.string,
          "confidence": Double(candidate.confidence),
          "x": Double(box.minX),
          "y": Double(1 - box.maxY),
          "width": Double(box.width),
          "height": Double(box.height),
          "block": -1  // Vision has no blocks; paragraphs are found in JS from line gaps.
        ])
      }

      return [
        "engine": "apple-vision",
        "results": [[
          "script": languages.first ?? "auto",
          "lines": lines
        ]]
      ]
    }
  }
}

extension CGImagePropertyOrientation {
  init(_ orientation: UIImage.Orientation) {
    switch orientation {
    case .up: self = .up
    case .upMirrored: self = .upMirrored
    case .down: self = .down
    case .downMirrored: self = .downMirrored
    case .left: self = .left
    case .leftMirrored: self = .leftMirrored
    case .right: self = .right
    case .rightMirrored: self = .rightMirrored
    @unknown default: self = .up
    }
  }
}
