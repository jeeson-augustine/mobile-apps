# Mobile apps

Mobile apps by **Jeeson Augustine**, co-authored with **Claude** (Anthropic).

Each app lives in its own folder with its own README, build setup and store guide.

| App | What it does | Platforms |
|---|---|---|
| [RoadPulse](roadpulse/) | Snap road damage such as potholes anywhere in the world; the app finds the responsible road authority (local, regional or national, with a checked Swiss directory) and sends the report by email or their online form, and can flag the spot on Google Maps. | iOS, Android (Expo / React Native) |
| [TremorTell](tremortell/) | Felt an earthquake or tremor? One tap records time and place; choose the felt intensity, add an optional voice message, and send it to the official seismology service (SED in Switzerland, USGS "Did You Feel It?", EMSC, INGV, BGS, GeoNet…). Emergency mode calls local emergency numbers in one tap. | iOS, Android (Expo / React Native) |
| [Textly](textly/) | Photograph a document or pick an image (gallery, screenshot, Google Lens save) and get its text, printed or handwritten, in an editable box with one-tap Copy and Share. On-device OCR (Apple Vision on iOS, Google ML Kit on Android), no account or API key; optional Google Cloud Vision for hard handwriting and more scripts. | iOS, Android (Expo / React Native) |

## Adding an app

Create a new top-level folder `<app-name>/` with its own `README.md`. Keep app code, assets and
docs inside that folder so apps don't conflict with each other.

## Credits

Author: Jeeson Augustine · Co-author: Claude (Anthropic)
