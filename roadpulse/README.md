# RoadPulse

**Snap a pothole. RoadPulse finds who fixes it.**

Created by **Jeeson Augustine** · co-authored with **Claude** (Anthropic).

RoadPulse is a cross-platform (iOS and Android) app built with Expo / React Native that works in any
town or city in the world. A passenger
photographs road damage, and the app:

1. **Takes the photo and its position.** It reads the phone's GPS at the moment of the snap, or the
   GPS stored in a picked photo's EXIF. A draggable pin on a map corrects a drifting fix.
2. **Checks the photo on the phone** with Google ML Kit image labeling (see
   [docs/ON_DEVICE_ML.md](docs/ON_DEVICE_ML.md) for why this replaces Google Lens).
3. **Works out the responsible authority, anywhere in the world** (see [Worldwide](#worldwide)).
   In Switzerland it uses official data and a checked directory:
   - **swisstopo** (`api3.geo.admin.ch`): the official municipality and canton, and whether the spot
     is on a **national road** (layer `ch.astra.nationalstrassenachsen`, about 25 m search radius).
   - **OpenStreetMap / Nominatim**: street name and road class.
   - Swiss rules: national roads → **ASTRA** (maintained in ZH/SH/SZ by **Gebietseinheit VII**);
     inside the cities of **Zurich** and **Winterthur** → the city; other main roads → the **canton**;
     everything else → the **municipality**. The user can correct the guess with one tap.
4. **Sends the report** through that authority's channel:
   - **Email** with a bilingual (German/English) text, coordinates, map links and the photo attached,
     in the phone's own mail app. The user presses Send.
   - **Official online form**, e.g. the City of Zurich's **«Züri wie neu»**, opened at the photo's
     position, with the report text on the clipboard and the photo saved to the gallery.
   - **Online search** for the contact when no verified channel is known (municipalities, other cantons).
5. **Flags it on Google Maps**: opens the exact spot in Google Maps with the text on the clipboard.
   Google has no public API that lets an app post comments or road reports to Maps, so the user
   finishes it with Maps' own "Suggest an edit" or "Report" button.

No account, no backend, no tracking. Photos and positions stay on the phone until the user sends a report.

## Worldwide

RoadPulse works in any town or city, in three layers:

1. **Free open data, built in.** OpenStreetMap gives the street, road class/number, town, region
   and country. Wikidata gives the town hall's official website, email and phone. Motorways are
   treated as national, main roads as regional, other streets as local; the user can correct it.
2. **National reporting platforms** that route reports to the right council by themselves:
   FixMyStreet (UK), FixaMinGata (Sweden), Popravi.to (Croatia), Snap Send Solve (Australia, New
   Zealand). See [`src/config/platforms.ts`](src/config/platforms.ts).
3. **Online authority search** with Claude and web search, via the small
   [`finder/`](finder/) service: it finds the body that maintains the road and its official form,
   email or app, with sources. The app runs it automatically wherever the checked directory has no
   answer, and the user can re-run it. It needs your Claude API key on a server (setup in
   [finder/README.md](finder/README.md)); without it, layers 1 and 2 plus a web search link still work.

Reports abroad are written in English and ask the authority to forward them if the road isn't theirs.

## Verified contacts in Switzerland (December 2026)

| Authority | Covers | Channel | Source |
|---|---|---|---|
| City of Zurich – Züri wie neu | All non-national roads in the city | Web form `zueriwieneu.ch/report/new?latitude=…&longitude=…` | [zueriwieneu.ch](https://www.zueriwieneu.ch/) |
| Canton of Zurich – Tiefbauamt, Strasseninspektorat | Cantonal roads outside Zurich/Winterthur | tba.strassen@bd.zh.ch, +41 43 259 31 24 | [zh.ch](https://www.zh.ch/de/mobilitaet/strassennetz/strassenunterhalt/strassenreparaturen.html) |
| Gebietseinheit VII (for ASTRA) | National roads in ZH, SH, SZ | ge7.tba@bd.zh.ch, +41 43 258 78 00 | [zh.ch](https://www.zh.ch/de/baudirektion/tiefbauamt/organisation.html) |
| ASTRA (other cantons) | National roads | Search + [branch contacts](https://www.astra.admin.ch/de/kontaktadressen-der-filialen) | [astra.admin.ch](https://www.astra.admin.ch/de/gebietseinheiten) |

Add more cities and cantons in [`src/config/authorities.ts`](src/config/authorities.ts).

## Project layout

```
App.tsx                      app shell
src/ReportFlow.tsx           the single-screen report flow (home → review → done)
src/config/authorities.ts    verified authority contacts
src/config/credits.ts        app name and credits
src/services/geo.ts          swisstopo, OpenStreetMap and Wikidata lookups
src/services/finder.ts       client for the online authority search
src/config/platforms.ts      national reporting platforms (FixMyStreet etc.)
src/services/resolveAuthority.ts   which authority is responsible (pure, unit-tested)
src/services/recognition.ts  ML Kit on-device labeling + damage-type suggestion
src/services/photo.ts        camera / gallery, EXIF GPS, compression
src/services/reportText.ts   bilingual report text
src/services/send.ts         email, web form, Google Maps hand-off
src/__tests__/               Jest tests
docs/                        store submission, ML notes, privacy policy
finder/                      online authority search service (Claude + web search, Cloudflare Worker)
```

## Run it

```bash
cd roadpulse
npm install
npm test                 # unit tests
npm run typecheck
npx expo prebuild        # optional: generate native projects locally
npx expo run:android     # or: npx expo run:ios  (needs Android Studio / Xcode)
```

ML Kit is a native module, so the app runs in a **development build**, not Expo Go
(in Expo Go everything works except the on-device check, which is skipped). Without a local
toolchain, build in the cloud: `npx eas-cli@latest build --profile development`.

The Android in-app map needs a Google **Maps SDK for Android** key in `GOOGLE_MAPS_ANDROID_API_KEY`
(see [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md)). iOS uses Apple Maps and needs no key.

## Store release

Step-by-step guide: [docs/STORE_SUBMISSION.md](docs/STORE_SUBMISSION.md).
Privacy policy to publish: [docs/PRIVACY.md](docs/PRIVACY.md).

## Safety

The app tells users to report only as passengers or when stopped, and to call the local emergency number (117 police in Switzerland, 112 in Europe) for
dangerous situations. Keep this in the store listing too.
