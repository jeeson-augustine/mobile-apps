# Publishing TremorTell to the App Store and Google Play

Everything in code is ready. What is left needs **your** developer accounts, payments and identity,
so only you can do it. Steps in order; figures as of December 2026. If you already set these
accounts up for RoadPulse, reuse them and skip section 1.

## 1. Accounts you need (you)

| Account | Cost | Notes |
|---|---|---|
| [Apple Developer Program](https://developer.apple.com/programs/enroll/) | USD 99 / year | Enrol as an individual with your Apple ID (two-factor on). Approval takes 1–2 days. |
| [Google Play Console](https://play.google.com/console/signup) | USD 25 once | Personal account needs government ID verification. **New personal accounts must run a closed test with at least 12 testers for 14 days** before production. |
| [Expo / EAS](https://expo.dev/signup) | Free tier is enough | Builds and signs the apps in the cloud, so you need no Mac for iOS. |

No API keys or servers are needed: the app uses only free, keyless services.

## 2. Before the first build

1. **Check the name.** Search "TremorTell" in both stores and on [Swissreg](https://www.swissreg.ch/).
   If taken, change `name` in `app.json` (alternatives: "FeltQuake", "QuakeTell"). The bundle ID
   `ch.jeesonaugustine.tremortell` can stay.
2. **Icon and splash.** `assets/` still holds the placeholder images copied from RoadPulse. Replace
   `icon.png` (1024×1024), `android-icon-*.png` and `splash-icon.png` with TremorTell artwork.
3. **Re-check the emergency numbers** in `src/config/emergencyNumbers.ts` and the agency links in
   `src/config/agencies.ts` (open each link once). Both stores look closely at safety claims.
4. **Optional: tell the agencies.** A short email to SED (seismo.ethz.ch contact page), EMSC and
   USGS saying the app links to their felt-report forms is courteous and may get you feedback.
   The app does not use their names as endorsements; keep it that way in the store listing.
5. **Privacy policy URL.** Both stores need one. Publish `docs/PRIVACY.md`, e.g. as a GitHub Pages
   page or a public gist, and keep the URL.

## 3. Build (from `tremortell/`)

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init                       # links the project to your Expo account
npx eas-cli@latest build --platform all --profile production
```

EAS asks to create the iOS certificates and the Android upload key. Answer **yes** and let EAS manage them.

## 4. Google Play

1. Play Console → *Create app* → name, default language, *App*, *Free*.
2. Fill in *App content*: privacy policy URL, **no ads**, content rating questionnaire, target
   audience 13+ or 18+, **Data safety**: collects *Approximate and precise location* and *Audio
   (voice or sound recordings)*, processed on the device, **not collected by the developer, not
   shared**; no tracking. Position is sent to USGS/EMSC/OpenStreetMap only as an anonymous query:
   declare it as *shared* only if Play's wizard asks about third-party lookups.
3. Upload the `.aab`: `npx eas-cli@latest submit --platform android` (needs a Google service
   account key, see [Expo docs](https://docs.expo.dev/submit/android/)), or upload it by hand.
4. Create a **closed test** track, add 12+ testers' emails, keep it running 14 days, then apply
   for production.
5. Store listing: short description, full description (below), at least 2 phone screenshots,
   512×512 icon, 1024×500 feature graphic. Category: *Weather* or *Tools*.

## 5. Apple App Store

1. [App Store Connect](https://appstoreconnect.apple.com/) → *Apps* → *+* → bundle ID
   `ch.jeesonaugustine.tremortell`, SKU `tremortell`.
2. `npx eas-cli@latest submit --platform ios` uploads the build to TestFlight.
3. Fill in: privacy policy URL, **App Privacy** (Location and Audio Data, *not collected* by the
   developer, *not used for tracking*), age rating, category *Utilities* or *Weather*,
   screenshots for 6.9" and 6.5" iPhones.
4. Review notes for Apple: *"TremorTell lets people report a felt earthquake to official
   seismological services (SED, USGS, EMSC, INGV…) by opening the agency's own web form with the
   report text copied. It does not issue earthquake warnings. The emergency screen only opens the
   phone dialer with the local emergency number; the user places the call. The app states on
   screen that it does not replace emergency services. Test location: Zurich (47.3769, 8.5417)."*
5. Submit for review. Apple is careful with safety apps: keep the description factual (it reports
   felt shaking, it does not predict or warn).

## Store text (draft)

**Short description:** Felt an earthquake? Report it to the official seismology service in seconds.

**Full description:**
> Felt the ground shake? TremorTell records the exact time and place with one tap and helps you
> report it to the official seismological service for where you are, anywhere in the world: the
> Swiss Seismological Service (SED) at ETH Zurich, USGS "Did You Feel It?", EMSC, INGV in Italy,
> the British Geological Survey, GeoNet in New Zealand and more. Your reports help seismologists
> map the shaking within minutes.
>
> • One tap records the time and your position
> • Say how strong it was on a simple, plain-language intensity scale
> • Add an optional voice message
> • Shows which earthquake you probably felt
> • Emergency mode: call local emergency numbers with one tap, send your location, record a voice
>   message for family, and follow drop-cover-hold-on safety steps
> • No account, no ads, no tracking, works without any sign-up
>
> TremorTell does not replace calling emergency services and does not give earthquake warnings.
> If anyone is hurt or in danger, call your local emergency number.
>
> Created by Jeeson Augustine, co-authored with Claude.

## Updates

Bump `version` in `app.json` for each release (build numbers auto-increment), build again and
submit. JavaScript-only fixes can ship instantly with `npx eas-cli@latest update`.
