# Publishing Textly to the App Store and Google Play

Everything in code is ready. What is left needs **your** developer accounts, payments and identity,
so only you can do it. If you already set these accounts up for RoadPulse or TremorTell, reuse them
and skip section 1.

## 1. Accounts you need (you)

| Account | Cost | Notes |
|---|---|---|
| [Apple Developer Program](https://developer.apple.com/programs/enroll/) | USD 99 / year | Enrol with your Apple ID (two-factor on). Approval takes 1–2 days. |
| [Google Play Console](https://play.google.com/console/signup) | USD 25 once | Personal accounts need ID verification. **New personal accounts must run a closed test with at least 12 testers for 14 days** before production. |
| [Expo / EAS](https://expo.dev/signup) | Free tier is enough | Builds and signs in the cloud, so you need no Mac for iOS. |

No API key or server is needed. (The Cloud Vision key is each user's own, entered in the app.)

## 2. Before the first build

1. **Check the name.** "Textly" is used by other products (a Shopify app, a VoIP app), and App
   Store names must be unique. If "Textly" is taken in a store, use a longer store name such as
   **"Textly: Photo to Text"** or **"Textly – Scan & Copy Text"**; the app's home-screen name can
   stay "Textly". Change `name` in `app.json` only if you want a different home-screen name.
2. **Icon and splash.** `assets/` still holds the placeholder images copied from RoadPulse. Replace
   `icon.png` (1024×1024), `android-icon-*.png` and `splash-icon.png` with Textly artwork.
3. **Privacy policy URL.** Publish `docs/PRIVACY.md` (GitHub Pages or a public gist) and keep the URL.
4. **Test on real phones**: a printed page, a handwritten note, a screenshot, and a non-Latin page
   (e.g. Hindi, Chinese). Simulators have no camera.

## 3. Build (from `textly/`)

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init                       # links the project to your Expo account
npx eas-cli@latest build --platform all --profile production
```

Let EAS create and manage the iOS certificates and Android upload key (answer **yes**).
The iOS build has two targets: the app and its share extension ("Textly Share", bundle ID
`ch.jeesonaugustine.textly.share-extension`, App Group `group.ch.jeesonaugustine.textly`). EAS
asks to register both and creates a provisioning profile for each; answer **yes** each time. Do
not add `appExtensions` to `app.json` by hand; the share plugin does it.

## 4. Google Play

1. Play Console › *Create app* › name, default language, *App*, *Free*.
2. *App content*: privacy policy URL, **no ads**, content rating questionnaire, target audience
   13+. **Data safety**: *Photos* processed on device, **not collected, not shared**. If you want to
   be strict about the optional cloud feature: *Photos* shared with Google **only when the user
   enables it**, *optional*, encrypted in transit.
3. Upload the `.aab` (`npx eas-cli@latest submit --platform android`, needs a Google service
   account key, see [Expo docs](https://docs.expo.dev/submit/android/)), or upload it by hand.
4. **Closed test**: add 12+ testers' emails, keep it running 14 days, then apply for production.
5. Store listing: short and full description (below), 2+ phone screenshots, 512×512 icon,
   1024×500 feature graphic. Category: *Productivity* or *Tools*.

## 5. Apple App Store

1. [App Store Connect](https://appstoreconnect.apple.com/) › *Apps* › *+* › bundle ID
   `ch.jeesonaugustine.textly`, SKU `textly`.
2. `npx eas-cli@latest submit --platform ios` uploads the build to TestFlight.
3. Fill in: privacy policy URL, **App Privacy**: *Data Not Collected* (on-device; the optional
   cloud feature sends images to Google under the user's own key, not to you), age rating 4+,
   category *Productivity* or *Utilities*, screenshots for 6.9" and 6.5" iPhones (and iPad, since
   `supportsTablet` is on; set it to `false` in `app.json` to skip iPad).
4. Review notes: *"Textly reads text from a photo or image on the device (Apple Vision) and shows
   it as editable text to copy or share. No account. Optional: users can enter their own Google
   Cloud Vision API key in Settings; it is off by default."*
5. Submit for review. In TestFlight, check that Textly appears in the share sheet of Photos
   (scroll the app row, or *More* to switch it on).

## Store text (draft)

**Short description:** Photograph a document and copy its text, printed or handwritten.

**Full description:**
> Textly turns a photo into text you can copy. Photograph a page with your camera, or pick a
> screenshot or gallery image, and Textly reads the text, including neat handwriting, right on
> your phone. Edit it, then copy it into any app or share it in one tap.
>
> • Works offline, no account, nothing uploaded
> • Printed text and handwriting
> • Many languages and scripts: Latin-alphabet languages, Chinese, Japanese, Korean, Hindi and
>   other Devanagari languages, plus Russian, Ukrainian, Thai, Arabic and more on iPhone
> • Share images straight from Google Lens, Photos or any app, or paste a copied image
> • Optional Google Cloud Vision with your own key for difficult handwriting and more scripts
>
> Created by Jeeson Augustine, co-authored with Claude (Anthropic).
