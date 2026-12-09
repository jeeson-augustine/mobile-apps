# RoadPulse authority finder

A tiny web service that makes RoadPulse work **in any town or city in the world**.

Given where a photo of road damage was taken (coordinates, street, road class, town, region,
country), it asks **Claude** (`claude-opus-5-5`) with Anthropic's **web search** tool to find:

- which public body maintains that road (national, regional or local), and why;
- that body's official reporting channel: online form, email, reporting app or phone;
- the official pages it used as sources.

It only returns contact details it found on official pages and never invents an email address.
The app shows the sources so the user can check them, and treats the answer as unverified.

Created by Jeeson Augustine · co-authored with Claude (Anthropic).

## Optional

RoadPulse does **not** need this service. Without it the app still works worldwide, with no key:
OpenStreetMap and Wikidata, national platforms such as FixMyStreet, and an on-device scan of the
town's official website for its reporting page and email. This service adds Claude's reasoning
about which body owns the road, which helps most for regional and national roads.

## Why a server?

The Claude API key must stay secret, so it cannot live inside the app. This service holds the key
and the app calls it.

## Deploy to Cloudflare Workers (free plan is enough)

```bash
cd roadpulse/finder
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY     # from https://platform.claude.com/ (API keys)
npx wrangler secret put APP_TOKEN             # any long random string
npx wrangler deploy                           # prints https://roadpulse-finder.<you>.workers.dev
```

Then give the app the URL and token (EAS environment variables, so they go into store builds):

```bash
cd ..
npx eas-cli@latest env:create --name EXPO_PUBLIC_FINDER_URL   --value https://roadpulse-finder.<you>.workers.dev --environment production
npx eas-cli@latest env:create --name EXPO_PUBLIC_FINDER_TOKEN --value <APP_TOKEN>  --environment production
```

`APP_TOKEN` ships inside the app, so it only keeps casual traffic out. For a public launch,
add Cloudflare rate limiting on the route and set a monthly spend limit in the Claude Console.

## Cost

Each lookup is one Claude request with up to 6 web searches: roughly a few US cents. Answers
are cached per ~1 km area for a week inside each worker instance, and the app only calls the
finder when the spot is not in RoadPulse's checked Swiss directory.

## Try it locally

```bash
export ANTHROPIC_API_KEY=...        # or: ant auth login
npx tsx src/cli.ts 51.5072 -0.1276 "London" GB
npx tsx src/cli.ts 48.1372 11.5756 "München" DE
```

## API

`POST /find-authority`, header `x-roadpulse-token: <APP_TOKEN>` (if set), JSON body:

```json
{ "lat": 48.1372, "lng": 11.5756, "countryCode": "de", "country": "Germany", "state": "Bavaria",
  "municipality": "Munich", "road": "Sendlinger Straße", "roadClass": "residential" }
```

Response: `authorityName`, `roadOwner`, `reasoning`, `reportFormUrl`, `email`, `phone`, `appName`,
`language`, `confidence`, `sources[]`.
