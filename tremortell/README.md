# TremorTell

**Felt an earthquake? Tell the experts in seconds.**

Created by **Jeeson Augustine** · co-authored with **Claude** (Anthropic).

TremorTell is a cross-platform (iOS and Android) app built with Expo / React Native that lets
anyone, anywhere in the world, report a felt earthquake or tremor the moment it happens, and get
help fast if it is serious.

> **TremorTell does not replace calling emergency services.** If anyone is hurt, trapped or in
> danger, call the local emergency number first. The app says this on every screen that matters.

## What it does

1. **One tap: "I feel an earthquake".** The time is recorded at the tap, before anything else. The
   phone's last known position answers at once and a fresh GPS fix replaces it a moment later. The
   phone's own geocoder (no API key) turns it into an address, town and country; OpenStreetMap is
   the backup.
2. **How strong was it?** Nine plain-language choices on the European Macroseismic Scale
   (EMS-98, II to X+), which for these levels is about the same as the Modified Mercalli scale
   (MMI) used by USGS. Plus where you were (indoors/upper floor/outdoors/vehicle), what you noticed
   (rattling, objects fell, cracks, someone injured…) and free notes.
3. **Optional voice message** (up to 2 minutes), recorded on the phone with `expo-audio`. You can
   listen to it, delete it, or send it to anyone through the share sheet.
4. **Which earthquake was it?** The app asks the agencies' own free event services (USGS and EMSC
   FDSN, no key) for events in the last hour that could be felt where you are, and shows the
   likely one. In the first minutes it is often not listed yet; the report works without it.
5. **Sends it to the responsible authority** through its official felt-report channel (see below).
   No agency offers an API for submitting felt reports, so the app opens their own form in an in-app
   browser with your report text copied, ready to paste. Where a form accepts it, the link already
   points to the matched event (USGS).
6. **Emergency mode**, from the home screen or automatically suggested when you choose intensity
   VII or more, or "someone injured"/"building damaged":
   - one-tap calling of the local emergency numbers (112, 911, 999, 000, 144, 117, 118, 1414 Rega…)
     for 65 countries; the country comes from GPS, or from the phone's region setting when
     offline; 112 is the fallback. The tap opens the dialer with the number; you press call.
   - "Send my location" by SMS or any messenger, with coordinates and a map link;
   - an emergency voice message to send to family or helpers;
   - short "drop, cover, hold on" and after-shaking safety steps, including the tsunami rule.

Reports are kept only on the phone (last 50). No account, no backend, no tracking, no API key.

## Where reports go

The country's own service comes first, then the international services that accept felt reports
from anywhere. Links checked December 2026 ([`src/config/agencies.ts`](src/config/agencies.ts)).

| Where | Service | Official channel |
|---|---|---|
| Switzerland, Liechtenstein | **SED – Swiss Seismological Service at ETH Zurich** | [Did you feel an earthquake?](https://www.seismo.ethz.ch/en/earthquakes/did-you-feel-an-earthquake/) form, opened in DE/FR/IT/EN by phone language |
| USA and territories; also worldwide | **USGS "Did You Feel It?"** | Event form `earthquake.usgs.gov/earthquakes/eventpage/<id>/tellus` when matched, otherwise the [unknown-event form](https://earthquake.usgs.gov/earthquakes/eventpage/tellus) |
| Worldwide | **EMSC LastQuake** (Euro-Mediterranean Seismological Centre) | [m.emsc.eu](https://m.emsc.eu/) "I felt an earthquake"; also the LastQuake app |
| Italy, San Marino, Vatican | **INGV** "Hai sentito il terremoto?" | [haisentitoilterremoto.it](https://www.haisentitoilterremoto.it/) |
| France, Monaco | **BCSF-Rénass** | [franceseisme.fr](https://www.franceseisme.fr/english.php) |
| United Kingdom, Isle of Man, Channel Islands | **British Geological Survey** | [Earthquake questionnaire](https://earthquakes.bgs.ac.uk/questionnaire/EqQuestIntro.html) |
| Austria | **GeoSphere Austria** | [Reporting earthquakes](https://geosphere.at/en/data/citizen-science/reporting-earthquakes) |
| Canada | **Earthquakes Canada** (NRCan) | [Did you feel it?](https://earthquakescanada.nrcan.gc.ca/dyfi-lavr/form-en.php) |
| New Zealand | **GeoNet** | [felt.geonet.org.nz](https://felt.geonet.org.nz/) |
| Anywhere else | Lookup | EMSC and USGS (both take reports worldwide) plus a one-tap search for the country's seismological service and its felt-report page |

Add a country by appending an entry to `AGENCIES` with its ISO country codes.

**Why the voice message is not sent to the agencies:** none of their felt-report forms accepts
audio. The voice message is for family, helpers, or a local authority that asks for it, and is
shared through the phone's share sheet (WhatsApp, Signal, Mail, …).

## Project layout

```
App.tsx                       app shell
src/ReportFlow.tsx            home → felt report → send
src/EmergencyScreen.tsx       emergency mode: call, share location, voice message, safety steps
src/config/agencies.ts        official felt-report channels and routing by country
src/config/emergencyNumbers.ts emergency numbers by country (112 fallback)
src/config/intensity.ts       EMS-98 / MMI felt-intensity choices
src/config/credits.ts         app name and credits
src/services/location.ts      fast position, device geocoder, OpenStreetMap fallback
src/services/quakes.ts        USGS + EMSC FDSN event lookup and "which quake was it" matching
src/services/reportText.ts    report and emergency message text
src/services/voice.ts         voice message recording (expo-audio)
src/services/send.ts          agency forms, dialer, SMS, share sheet
src/services/history.ts       reports saved on the phone
src/__tests__/                Jest tests
docs/                         store submission guide, privacy policy
```

## Run it

```bash
cd tremortell
npm install
npm test                 # unit tests
npm run typecheck
npx expo start           # runs in Expo Go: every module used is in the Expo SDK
npx expo run:android     # or: npx expo run:ios  (needs Android Studio / Xcode)
```

Without a local toolchain, build in the cloud: `npx eas-cli@latest build --profile development`.

## Store release

Step-by-step guide: [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md).
Privacy policy to publish: [docs/PRIVACY.md](docs/PRIVACY.md).

## Credits

Author: Jeeson Augustine · Co-author: Claude (Anthropic)
