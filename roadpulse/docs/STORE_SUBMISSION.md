# Publishing RoadPulse to the App Store and Google Play

Everything in code is ready. What is left needs **your** developer accounts, payments and identity,
so only you can do it. Steps in order; figures checked December 2026.

## 1. Accounts you need (you)

| Account | Cost | Notes |
|---|---|---|
| [Apple Developer Program](https://developer.apple.com/programs/enroll/) | USD 99 / year | Enrol as an individual with your Apple ID (two-factor on). Approval takes 1–2 days. |
| [Google Play Console](https://play.google.com/console/signup) | USD 25 once | Personal account needs government ID verification. **New personal accounts must run a closed test with at least 12 testers for 14 days** before production. |
| [Expo / EAS](https://expo.dev/signup) | Free tier is enough | Builds and signs the apps in the cloud, so you need no Mac for iOS. |
| [Google Cloud](https://console.cloud.google.com/) | Free within quota | Only for the Android in-app map key (Maps SDK for Android). |
| [Claude Console](https://platform.claude.com/) + [Cloudflare](https://dash.cloudflare.com/sign-up) | Pay per use (a few cents per lookup); Cloudflare free plan | Optional: only for the Claude online authority search (`finder/`). |

## 2. Before the first build

1. **Check the name.** Search "RoadPulse" in both stores and on
   [Swissreg](https://www.swissreg.ch/). If taken, change `name` in `app.json` (alternatives:
   "Jeeson Road Repair", "PotholePilot"). The bundle ID `ch.jeesonaugustine.roadpulse` can stay.
2. **Icon and splash.** Replace the Expo placeholders in `assets/` (`icon.png` 1024×1024,
   `android-icon-*.png`, `splash-icon.png`).
3. **Android Maps key.** In Google Cloud: create a project → enable *Maps SDK for Android* →
   create an API key restricted to Android apps with package `ch.jeesonaugustine.roadpulse` and
   the SHA-1 that EAS shows under *Credentials*. Then:
   ```bash
   npx eas-cli@latest env:create --name GOOGLE_MAPS_ANDROID_API_KEY --value <key> --environment production --visibility sensitive
   ```
4. **Optional: online authority search with Claude.** The app works worldwide without it. Deploy `finder/` and set
   `EXPO_PUBLIC_FINDER_URL` / `EXPO_PUBLIC_FINDER_TOKEN` as EAS environment variables
   (steps in [finder/README.md](../finder/README.md)). Needs a Claude API account with billing.
5. **Privacy policy URL.** Both stores need one. Publish `docs/PRIVACY.md`, e.g. as a GitHub Pages
   page or a public gist, and keep the URL.

## 3. Build (from `roadpulse/`)

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init                       # links the project to your Expo account
npx eas-cli@latest build --platform all --profile production
```

EAS asks to create the iOS certificates and the Android upload key. Answer **yes** and let EAS manage them.

## 4. Google Play

1. Play Console → *Create app* → name, default language, *App*, *Free*.
2. Fill in *App content*: privacy policy URL, **no ads**, content rating questionnaire,
   target audience 18+ (simplest), **Data safety**: collects *Approximate and precise location*
   and *Photos*, **not shared with the developer**, sent only when the user sends a report; no
   tracking; data not collected by the developer.
3. Upload the `.aab`: `npx eas-cli@latest submit --platform android` (needs a Google service
   account key, see [Expo docs](https://docs.expo.dev/submit/android/)), or upload it by hand.
4. Create a **closed test** track, add 12+ testers' emails, keep it running 14 days, then apply
   for production.
5. Store listing: short description, full description (below), at least 2 phone screenshots,
   512×512 icon, 1024×500 feature graphic.

## 5. Apple App Store

1. [App Store Connect](https://appstoreconnect.apple.com/) → *Apps* → *+* → bundle ID
   `ch.jeesonaugustine.roadpulse`, SKU `roadpulse`.
2. `npx eas-cli@latest submit --platform ios` uploads the build to TestFlight.
3. Fill in: privacy policy URL, **App Privacy** (Location and Photos, *not linked to identity*,
   *not used for tracking*), age rating, category *Navigation* or *Utilities*, screenshots for
   6.9" and 6.5" iPhones.
4. Review notes for Apple: *"The app uses on-device ML Kit labeling. Reports are sent only by the
   user through their own mail app or the authority's website. Test location: Bahnhofstrasse,
   Zürich (47.3769, 8.5417)."*
5. Submit for review. Reviews currently take from a few days to several weeks.

## Store text (draft)

**Short description:** Snap a pothole anywhere. RoadPulse finds who fixes it and sends your report.

**Full description:**
> RoadPulse turns every passenger into a road inspector, anywhere in the world. Photograph a
> pothole, cracked asphalt or a loose manhole cover, and RoadPulse reads where you are, works out
> who maintains that road – your town, the region or the national roads agency – finds their
> official reporting channel online, and sends your report straight to them: by email with the
> photo attached, through their official online form (such as Zurich's «Züri wie neu») or a
> national platform like FixMyStreet. You can also flag the spot on Google Maps.
>
> • On-device photo check with Google ML Kit – your photo stays on your phone
> • Finds the responsible authority worldwide, with official Swiss geodata from swisstopo
> • Clear reports with exact coordinates and map links
> • No account, no ads, no tracking
>
> Please only use RoadPulse as a passenger or when stopped. In an emergency call your local
> emergency number.
>
> Created by Jeeson Augustine, co-authored with Claude.

## Updates

Bump `version` in `app.json` for each release (build numbers auto-increment), build again and
submit. JavaScript-only fixes can ship instantly with `npx eas-cli@latest update`.
