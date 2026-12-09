/**
 * Optional cloud OCR with Google Cloud Vision (DOCUMENT_TEXT_DETECTION), which reads
 * handwriting in many more languages than the on-device engines. Off by default; it needs the
 * user's own API key, entered in Settings and stored only in the phone's secure storage.
 * Docs: https://cloud.google.com/vision/docs/handwriting
 */
export const CLOUD_VISION_URL = 'https://vision.googleapis.com/v1/images:annotate';

export function buildCloudRequest(base64Jpeg: string, languageHints: string[] = []) {
  return {
    requests: [
      {
        image: { content: base64Jpeg },
        features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
        ...(languageHints.length ? { imageContext: { languageHints } } : {}),
      },
    ],
  };
}

export function parseCloudResponse(json: unknown): string {
  const body = json as {
    error?: { message?: string };
    responses?: { fullTextAnnotation?: { text?: string }; textAnnotations?: { description?: string }[]; error?: { message?: string } }[];
  };
  if (body?.error?.message) throw new Error(body.error.message);
  const first = body?.responses?.[0];
  if (first?.error?.message) throw new Error(first.error.message);
  return first?.fullTextAnnotation?.text ?? first?.textAnnotations?.[0]?.description ?? '';
}

/** Vision hints are plain language codes ("de", "zh-Hant"); turn "de-DE" into "de". */
export function toCloudHints(codes: string[]): string[] {
  return codes.map((c) => (c.startsWith('zh-') ? c : c.split('-')[0]));
}

export async function cloudRecognize(base64Jpeg: string, apiKey: string, languageHints: string[] = []): Promise<string> {
  const res = await fetch(`${CLOUD_VISION_URL}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildCloudRequest(base64Jpeg, toCloudHints(languageHints))),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((json as { error?: { message?: string } })?.error?.message ?? `Cloud OCR failed (${res.status})`);
  }
  return parseCloudResponse(json);
}
