// Try the finder from a terminal:  npx tsx src/cli.ts 51.5072 -0.1276 "London" GB
import Anthropic from '@anthropic-ai/sdk';
import { findAuthority } from './finder';

const [lat, lng, municipality, countryCode] = process.argv.slice(2);
findAuthority(new Anthropic(), { lat: Number(lat), lng: Number(lng), municipality, countryCode })
  .then((r) => console.log(JSON.stringify(r, null, 2)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
