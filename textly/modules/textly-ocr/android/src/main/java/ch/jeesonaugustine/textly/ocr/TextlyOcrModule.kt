// Textly on-device OCR for Android, using Google ML Kit Text Recognition v2.
// Created by Jeeson Augustine · co-authored with Claude (Anthropic).
package ch.jeesonaugustine.textly.ocr

import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class TextlyOcrModule : Module() {
  private val scripts = listOf("latin", "chinese", "devanagari", "japanese", "korean")
  private val recognizers = mutableMapOf<String, TextRecognizer>()

  private fun recognizer(script: String): TextRecognizer = recognizers.getOrPut(script) {
    when (script) {
      "chinese" -> TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
      "devanagari" -> TextRecognition.getClient(DevanagariTextRecognizerOptions.Builder().build())
      "japanese" -> TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build())
      "korean" -> TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
      else -> TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("TextlyOcr")

    Constants("engine" to "mlkit")

    AsyncFunction("supportedLanguages") { scripts }

    // Recognises text in the image at `uri` (file:// or content://).
    // options.scripts: which ML Kit script models to run; empty = all of them (the JS side picks the best).
    AsyncFunction("recognize") { uri: String, options: Map<String, Any?> ->
      val context = appContext.reactContext ?: throw CodedException("E_CONTEXT", "App is not ready", null)
      val parsed = if (uri.startsWith("content://") || uri.startsWith("file://")) {
        Uri.parse(uri)
      } else {
        Uri.fromFile(File(uri))
      }
      val image = try {
        InputImage.fromFilePath(context, parsed)  // applies the photo's EXIF rotation
      } catch (e: Exception) {
        throw CodedException("E_IMAGE", "Could not open the image: ${e.message}", e)
      }

      @Suppress("UNCHECKED_CAST")
      val requested = (options["scripts"] as? List<String>)?.filter { it in scripts } ?: emptyList()
      val toRun = requested.ifEmpty { scripts }
      val width = image.width.toDouble().coerceAtLeast(1.0)
      val height = image.height.toDouble().coerceAtLeast(1.0)

      // Start all recognizers at once, then wait (this runs on a background thread).
      val tasks = toRun.associateWith { recognizer(it).process(image) }
      val results = tasks.map { (script, task) ->
        val lines = mutableListOf<Map<String, Any>>()
        try {
          val text = Tasks.await(task)
          text.textBlocks.forEachIndexed { blockIndex, block ->
            block.lines.forEach { line ->
              val box = line.boundingBox
              lines.add(
                mapOf(
                  "text" to line.text,
                  "confidence" to line.confidence.toDouble(),
                  "x" to (box?.left ?: 0) / width,
                  "y" to (box?.top ?: 0) / height,
                  "width" to (box?.width() ?: 0) / width,
                  "height" to (box?.height() ?: 0) / height,
                  "block" to blockIndex,
                  "language" to (line.recognizedLanguage ?: "")
                )
              )
            }
          }
        } catch (e: Exception) {
          // One script failing must not lose the others.
        }
        mapOf("script" to script, "lines" to lines)
      }

      mapOf("engine" to "mlkit", "results" to results)
    }

    OnDestroy {
      recognizers.values.forEach { it.close() }
      recognizers.clear()
    }
  }
}
