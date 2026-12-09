import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

/**
 * RoadPulse authority finder.
 *
 * Given where a photo of road damage was taken, Claude searches the web for the public body
 * that maintains that road and the official way to report damage to it (online form, app,
 * email or phone). It works for any town or city in the world.
 */

export const FinderInput = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  countryCode: z.string().max(3).optional(),
  country: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  county: z.string().max(80).optional(),
  municipality: z.string().max(80).optional(),
  road: z.string().max(120).optional(),
  roadClass: z.string().max(40).optional(),
  roadRef: z.string().max(40).optional(),
  officialWebsite: z.string().max(200).optional(),
});
export type FinderInput = z.infer<typeof FinderInput>;

export const FinderResult = z.object({
  authorityName: z.string().describe('Official name of the body that maintains this road, in the local language, with an English gloss in brackets if different'),
  roadOwner: z.enum(['national', 'regional', 'municipal', 'private', 'unknown']),
  reasoning: z.string().describe('One or two plain sentences on why this body is responsible'),
  reportFormUrl: z.string().nullable().describe('Official online form or reporting page for road damage, or null'),
  email: z.string().nullable().describe('Official email address for road damage reports, or null'),
  phone: z.string().nullable(),
  appName: z.string().nullable().describe('Official or officially endorsed reporting app, e.g. a 311 or FixMyStreet-style app, or null'),
  language: z.string().describe('ISO 639-1 code of the language the report should be written in'),
  confidence: z.enum(['high', 'medium', 'low']),
  sources: z.array(z.string()).describe('URLs of the pages that support the contact details'),
});
export type FinderResult = z.infer<typeof FinderResult>;

const SYSTEM = `You help citizens report road damage (potholes, broken surfaces, loose manhole covers) to the public body that actually maintains the road.

Work like this:
1. From the location facts, work out which level of government maintains this road. Many countries split roads between national, regional/state/provincial/county and municipal owners; road numbers and road class are strong hints. Search to confirm when unsure.
2. Find that body's official reporting channel for road damage. Prefer, in order: a dedicated online damage/defect form, an official reporting app or 311-style service, a specific roads/maintenance email address, a general contact email, a phone number.
3. Only report contact details you found on an official government page (or an official platform the government links to). Never guess or construct an email address. Use null when you could not find one.
4. List the pages you used as sources.

Be quick: a few targeted searches are usually enough.`;

function describe(input: FinderInput): string {
  const lines = [
    `Coordinates: ${input.lat.toFixed(6)}, ${input.lng.toFixed(6)}`,
    input.road && `Road: ${input.road}${input.roadRef ? ` (${input.roadRef})` : ''}`,
    input.roadClass && `OpenStreetMap road class: ${input.roadClass}`,
    input.municipality && `Municipality / city: ${input.municipality}`,
    input.county && `County / district: ${input.county}`,
    input.state && `State / region: ${input.state}`,
    (input.country || input.countryCode) && `Country: ${input.country ?? ''} ${input.countryCode ? `(${input.countryCode.toUpperCase()})` : ''}`.trim(),
    input.officialWebsite && `Municipality website (from Wikidata): ${input.officialWebsite}`,
  ].filter(Boolean);
  return `Road damage was photographed here:\n${lines.join('\n')}\n\nWho maintains this road, and how do I report the damage to them?`;
}

export async function findAuthority(client: Anthropic, input: FinderInput): Promise<FinderResult> {
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: describe(input) }];
  const params = {
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default' as const,
    system: SYSTEM,
    output_config: { effort: 'medium' as const, format: betaZodOutputFormat(FinderResult) },
    tools: [
      {
        type: 'web_search_20260318' as const,
        name: 'web_search' as const,
        max_uses: 6,
        user_location: input.countryCode ? { type: 'approximate' as const, country: input.countryCode.toUpperCase() } : undefined,
      },
    ],
  };

  // Web search runs a server-side loop that can pause; resend the paused turn to continue it.
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await client.beta.messages.parse({ ...params, messages });
    if (response.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: response.content });
      continue;
    }
    if (response.stop_reason === 'refusal') throw new Error('The request was declined.');
    if (!response.parsed_output) throw new Error(`No result (stop reason: ${response.stop_reason}).`);
    return response.parsed_output;
  }
  throw new Error('The search did not finish in time.');
}
