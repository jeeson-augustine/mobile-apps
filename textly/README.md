# Textly

**Photo in, text out. Ready to copy.**

Created by **Jeeson Augustine** · co-authored with **Claude** (Anthropic).

Textly is a cross-platform (iOS and Android) app built with Expo / React Native. Photograph a
document with the phone's normal camera, or pick an image (a gallery photo, a screenshot, an image
saved or copied from Google Lens), and Textly reads the text, printed or handwritten, into an
editable text box with one-tap **Copy** and **Share**. That's it.

No account, no backend, no API key: text recognition runs on the phone. A cloud engine is an
optional extra for hard handwriting and rare scripts.

## How it works

1. **Get an image**: *Take photo* (system camera), *Choose image or screenshot* (system photo
   picker, no gallery permission needed), *Paste image* (any image on the clipboard), or
   **Share to Textly** from any app: in Google Lens, Photos, Files or a browser tap *Share* and pick
   Textly; it opens and starts reading straight away.
2. **Read it on the phone**:
   - **iOS: Apple Vision** (`VNRecognizeTextRequest`, accurate mode, automatic language detection),
     the same engine as Live Text in Photos. Good with printed text and neat handwriting.
   - **Android: Google ML Kit Text Recognition v2** with all five script models bundled in the app
     (Latin, Chinese, Devanagari, Japanese, Korean), so it works offline from the first launch.
     In *Automatic* mode all five run at once and Textly keeps the best result (a model only counts if
     a fair share of what it read is in its own script; then the highest confidence-weighted
     character count wins).
3. **Edit, Copy, Share.** Lines stay lines, paragraphs get a blank line between them. The last 30
   scans are kept on the phone under *Recent* (long-press to delete; Settings › Clear).

Sharing into the app uses [`expo-share-intent`](https://github.com/achorein/expo-share-intent):
an Android `SEND image/*` intent filter, and on iOS a small share extension ("Textly Share",
bundle ID `ch.jeesonaugustine.textly.share-extension`) that hands the image to the app.

The native part of the OCR is a small local Expo module in [`modules/textly-ocr`](modules/textly-ocr)
(Swift for Vision, Kotlin for ML Kit). Expo autolinking picks it up; nothing to configure.

## Google Lens

Google Lens has **no public API**, so an app cannot call it. Textly uses the phones' own on-device
engines instead (on Android that is ML Kit, which comes from the same Google technology family).
To use something from Lens: tap *Share* in Lens and pick **Textly**, or copy / screenshot the image
and *Paste* or *Choose* it in Textly. (Lens itself can also copy text, but only by selecting it on screen; Textly
gives you the whole page as editable text.)

## Languages and handwriting: honest limits

"All languages" is not possible fully offline today. What each engine reads:

| Engine | Languages / scripts | Handwriting |
|---|---|---|
| **Apple Vision** (iOS 16.4+; list grows with iOS) | English, French, Italian, German, Spanish, Portuguese, Chinese (Simplified, Traditional), Cantonese, Japanese, Korean, Russian, Ukrainian, Thai, Vietnamese; recent iOS versions add Arabic, Turkish, Indonesian, Czech, Danish, Dutch, Norwegian, Malay, Polish, Romanian, Swedish. Settings shows the exact list from your iPhone. | Good for neat handwriting, best in Latin-script languages. Messy cursive and CJK handwriting are hit and miss. |
| **Google ML Kit** (Android) | Latin alphabet (100+ languages: English, German, French, Spanish, Portuguese, Italian, Dutch, Polish, Turkish, Vietnamese, Indonesian, Swahili…), Chinese, Devanagari (Hindi, Marathi, Nepali, Sanskrit), Japanese, Korean. | Trained mainly on print. Neat block letters often work; cursive usually does not. |
| **Google Cloud Vision** (optional, your key) | 100+ languages incl. Arabic, Hebrew, Cyrillic, Greek, Thai, Tamil, Malayalam, Bengali, Telugu… | The strongest of the three for handwriting in many languages. |

Not read on Android without the cloud option: Arabic, Hebrew, Cyrillic (Russian, Ukrainian),
Greek, Thai, and the South Indian, Bengali and other Indic scripts besides Devanagari. On an
iPhone, Russian, Ukrainian, Thai and Arabic work on device.

Tips for best results: good light, page flat and filling the frame, phone held straight above it,
one page per photo. Check names, numbers and handwriting before you use the text.

### Optional cloud OCR (Google Cloud Vision)

Settings › *Optional: Google Cloud Vision*: paste your own API key (Google Cloud project with the
Cloud Vision API enabled, [setup guide](https://cloud.google.com/vision/docs/setup)). The key is
kept in the phone's secure storage (Keychain / Android Keystore), never in the app code. Then
either switch on *Always use Cloud Vision* or tap *Try Google Cloud Vision* under a result.
The image (resized to at most 2048 px, JPEG) is sent to Google's `images:annotate` endpoint
with `DOCUMENT_TEXT_DETECTION`. Price (December 2026): first 1,000 pages a month free, then
USD 1.50 per 1,000 ([pricing](https://cloud.google.com/vision/pricing)). Restrict the key to the
Cloud Vision API in the Google Cloud console.

## Run it

The OCR is native code, so **Expo Go cannot run it**. Use a development build:

```bash
cd textly
npm install
npx eas-cli@latest build --profile development --platform android   # or ios; then install it
npx expo start --dev-client
```

Or with Xcode / Android Studio on your computer: `npx expo run:ios` / `npx expo run:android`.

Checks: `npm test` (layout, script picking, cloud parsing, history) and `npm run typecheck`.

## Project layout

```
textly/
  App.tsx                       app entry
  src/MainScreen.tsx            home, result (text box, Copy, Share), recent scans
  src/SettingsScreen.tsx        language, optional cloud key, privacy
  src/services/ocr.ts           on-device / cloud orchestration
  src/services/pickResult.ts    picks the best ML Kit script result
  src/services/layout.ts        lines → text with paragraphs
  src/services/cloudVision.ts   optional Google Cloud Vision client
  src/services/images.ts        camera, photo picker, clipboard image
  modules/textly-ocr/           native module: ios/ (Apple Vision), android/ (ML Kit)
  docs/PRIVACY.md               privacy policy for the stores
  docs/STORE_SUBMISSION.md      App Store and Google Play steps
```

## Not in this version (ideas)

- Automatic page edge detection and deskew (VisionKit document camera on iOS, ML Kit Document
  Scanner on Android).
- Multi-page scans and PDF import.

## Credits

Author: **Jeeson Augustine** · Co-author: **Claude** (Anthropic).
