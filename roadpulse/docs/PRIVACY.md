# RoadPulse privacy policy

_Last updated: 9 December 2026_

RoadPulse is made by Jeeson Augustine (co-authored with Claude by Anthropic). This policy explains
what the app does with your data.

## What the app uses

- **Camera and photos**: to take or pick a photo of road damage. Recognition runs on your phone.
- **Location** (only while the app is open): to know where the damage is.

## What leaves your phone

- **The position of the photo** (latitude/longitude, no photo, no personal data) is sent to:
  - swisstopo / the Swiss Confederation's geodata API (`api3.geo.admin.ch`), to find the municipality,
    canton and whether it is a national road;
  - OpenStreetMap Nominatim (`nominatim.openstreetmap.org`), to find the street, town and country;
  - Wikidata (`wikidata.org`), to find the town hall's official website and email;
  - the town's own official website, which the app reads like a browser would, to find its
    reporting page and contact email (nothing is sent to it except normal page requests);
  - if the app's online authority search is enabled: the RoadPulse finder service, which passes the
    position, street and town (no photo, no personal data) to Anthropic's Claude API with web search
    to find the responsible authority. Anthropic processes it under its commercial terms.
- **Your report** (photo, text, position, and your name if you add it) goes only to the authority
  you choose, and only when you press Send in your mail app or submit their online form.
- If you choose **Google Maps**, the position opens in Google Maps, under Google's own privacy policy.

## What we do not do

RoadPulse has no account, no analytics, no advertising and no tracking.
The finder service keeps a short-lived cache of authority answers per area (no personal data) to save cost. We do not collect, store or sell any personal data.

## Contact

Questions: open an issue at https://github.com/jeeson-augustine/mobile-apps or contact the developer
through the store listing.
