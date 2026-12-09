import Anthropic from '@anthropic-ai/sdk';
import { findAuthority, FinderInput, FinderResult } from './finder';

/**
 * HTTP endpoint for the RoadPulse app: POST /find-authority with FinderInput JSON.
 * Written against the standard fetch Request/Response API, so it runs on Cloudflare Workers
 * (see wrangler.toml), Deno Deploy, Vercel Edge or Node 18+.
 *
 * Env:
 *   ANTHROPIC_API_KEY  required, your Claude API key
 *   APP_TOKEN          optional, a shared token the app sends as X-RoadPulse-Token to deter casual abuse
 */
export interface Env {
  ANTHROPIC_API_KEY: string;
  APP_TOKEN?: string;
}

// Authorities rarely change: cache answers per ~1 km cell for the life of the worker instance.
const cache = new Map<string, { at: number; result: FinderResult }>();
const CACHE_MS = 7 * 24 * 3600 * 1000;

function cacheKey(i: FinderInput): string {
  return [i.lat.toFixed(2), i.lng.toFixed(2), (i.road ?? '').toLowerCase(), i.roadClass ?? ''].join('|');
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
  });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type, x-roadpulse-token',
      },
    });
  }
  if (url.pathname === '/health') return json({ ok: true });
  if (url.pathname !== '/find-authority' || request.method !== 'POST') return json({ error: 'not found' }, 404);
  if (env.APP_TOKEN && request.headers.get('x-roadpulse-token') !== env.APP_TOKEN) return json({ error: 'unauthorized' }, 401);

  let input: FinderInput;
  try {
    input = FinderInput.parse(await request.json());
  } catch {
    return json({ error: 'invalid input' }, 400);
  }

  const key = cacheKey(input);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return json({ ...hit.result, cached: true });

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  try {
    const result = await findAuthority(client, input);
    cache.set(key, { at: Date.now(), result });
    return json(result);
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'busy, try again shortly' }, 503);
    if (error instanceof Anthropic.APIError) return json({ error: `upstream error ${error.status}` }, 502);
    return json({ error: error instanceof Error ? error.message : 'failed' }, 500);
  }
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env),
};
