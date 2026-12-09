# On-device recognition: why ML Kit instead of Google Lens

**Google Lens has no public API.** Apps cannot send a photo to Lens and get results back, and
automating the Lens app would break Google's terms and the store review rules.

RoadPulse uses **Google ML Kit Image Labeling** instead (via `@react-native-ml-kit/image-labeling`):

- It is Google's own on-device vision SDK, the same family of models Lens builds on.
- It runs **offline on the phone** on both iOS and Android, is free, and needs no API key.
- The photo never leaves the phone for recognition, which keeps the privacy story simple for
  App Store and Play review.

## What it does today

ML Kit's base model returns general labels such as *Road*, *Asphalt*, *Soil*, *Puddle*, *Traffic
light*. `src/services/recognition.ts` turns them into:

- a **road scene check** (warns the user if the photo doesn't look like a road), and
- a **suggested damage type** (pothole, crack, manhole cover, marking, sign), which the user can change.

## Next step: a dedicated pothole model

For true pothole detection, train a small custom model (e.g. on a public pothole dataset with
TensorFlow Lite Model Maker or Google AutoML Vision Edge) and run it with
`react-native-fast-tflite` or ML Kit custom models. `scoreLabels()` is a pure function, so a custom
model only has to supply labels with confidences; the UI does not change.
