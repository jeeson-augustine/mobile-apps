/**
 * Keyless, on-device lookup of a town's reporting channel.
 *
 * Given the official website (from Wikidata/OpenStreetMap), the phone downloads the home page
 * and a few of its most promising pages, then picks out:
 *   - links to "report a problem / pothole / road damage" pages, in many languages;
 *   - official email addresses, preferring roads / public works / general contact mailboxes.
 * No API key, no server: only the town's own public website is contacted.
 */

export interface FoundLink {
  url: string;
  text: string;
  score: number;
}

export interface FoundEmail {
  email: string;
  score: number;
}

export interface SiteScanResult {
  site: string;
  /** Pages that clearly are for reporting problems (strong keywords). */
  reportLinks: FoundLink[];
  /** Pages about roads / street maintenance, when there is no clear report page. */
  roadPages: FoundLink[];
  /** The site's contact page or contact form. */
  contactPage?: FoundLink;
  emails: FoundEmail[];
  pagesScanned: number;
}

/** Words that mark a reporting page, by strength. Lower-case, accents kept. */
const STRONG = [
  // English
  'pothole', 'report a problem', 'report an issue', 'report a fault', 'report it', 'road defect', 'street defect', 'road damage', '311', 'fixmystreet',
  'report a street', 'report a road', 'street problem', 'street issue', 'road problem', 'highway fault', 'highways fault',
  // German
  'schlagloch', 'schaden melden', 'schäden melden', 'mängelmelder', 'mängel melden', 'meldung erfassen', 'strassenschaden', 'straßenschaden', 'züri wie neu',
  // French
  'nid-de-poule', 'nids-de-poule', 'signaler un problème', 'signaler une anomalie', 'signalement', 'dégât', 'voirie signaler',
  // Italian
  'buche', 'buca', 'segnalazione', 'segnala un problema', 'segnalazioni',
  // Spanish / Portuguese
  'bache', 'baches', 'incidencia', 'avisos', 'reportar un problema', 'buraco', 'ocorrência',
  // Dutch / Nordic / Polish
  'melding openbare ruimte', 'melding maken', 'meld een probleem', 'fejlmelding', 'felanmälan', 'vikailmoitus', 'zgłoś problem', 'zgłoszenie',
];
const MEDIUM = [
  'report', 'road', 'roads', 'highway', 'highways', 'street', 'streets', 'footway', 'pavement', 'public works', 'road maintenance',
  'melden', 'strassen', 'straßen', 'tiefbau', 'bauamt', 'werkhof', 'unterhalt',
  'signaler', 'voirie', 'travaux', 'chaussée',
  'segnalare', 'strade', 'lavori pubblici', 'manutenzione',
  'reportar', 'vía pública', 'calles', 'obras', 'rua', 'estradas',
  'meldingen', 'wegen', 'openbare ruimte', 'gata', 'veg', 'drogi',
  'anliegen', 'mängel', 'störung', 'hinweis', 'online schalter', 'fault', 'problem', 'problème', 'requests',
];
/** Reporting pages that are about something else: website bugs, housing repairs, cookies… */
const NEGATIVE = ['website', 'web site', 'webseite', 'site internet', 'accessibility', 'barrierefreiheit', 'accessibilité', 'cookie', 'housing', 'council tax', 'noise', 'benefit', 'datenschutz', 'privacy', 'newsletter', 'login', 'password', 'skip to', 'webmaster', 'factures', 'invoice', 'billing', 'rechnung'];

const CONTACT = ['contact', 'kontakt', 'contatti', 'contacto', 'contato', 'contactez', 'kontaktformular', 'contact us'];
const WEAK = [...CONTACT, 'services', 'dienstleistungen', 'guichet', 'e services', 'verwaltung', 'council', 'prestations', 'adresses utiles', 'useful addresses', 'mobilité', 'mobilite', 'mobility', 'verkehr'];

const EMAIL_GOOD = ['strassen', 'strasse', 'tiefbau', 'bauamt', 'werkhof', 'roads', 'highways', 'streets', 'publicworks', 'voirie', 'travaux', 'strade', 'lavoripubblici', 'obras', 'infrastruktur', 'infrastructure', 'unterhalt', 'gemeinde', 'stadt', 'ville', 'comune', 'ayuntamiento', 'council', 'info', 'contact', 'kontakt', 'kanzlei', 'service'];
const EMAIL_BAD = ['noreply', 'no-reply', 'webmaster', 'datenschutz', 'privacy', 'dpo', 'press', 'presse', 'media', 'jobs', 'career', 'hr@', 'personal', 'example', 'sentry', 'wixpress'];

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Short words must stand alone ("rua", "311"). Longer ones may start a compound
 * ("Strassenunterhalt"); strong ones may also sit inside one ("Schlaglochmelder").
 */
function has(t: string, w: string, anywhere: boolean): boolean {
  if (w.length < 6) return t.includes(` ${w} `);
  return anywhere ? t.includes(w) : t.includes(` ${w}`);
}

function linkHaystack(text: string, url: string): string {
  return ` ${norm(`${text} ${decodeSafe(url).replace(/[-_/.?=&#:,;()–]+/g, ' ')}`)} `;
}

export function scoreLinkText(text: string, url: string): number {
  const t = linkHaystack(text, url);
  let score = 0;
  for (const w of STRONG) if (has(t, w, true)) score += 10;
  for (const w of MEDIUM) if (has(t, w, false)) score += 3;
  for (const w of WEAK) if (has(t, w, false)) score += 1;
  if (NEGATIVE.some((w) => has(t, w, true))) score -= 20;
  return score;
}

export function isContactLink(l: FoundLink): boolean {
  const t = linkHaystack(l.text, l.url);
  return CONTACT.some((w) => has(t, w, false));
}

function decodeSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

const ENTITIES: Record<string, string> = {
  amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—',
  eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ugrave: 'ù',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', ntilde: 'ñ', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e] ?? m;
  });
}

function stripTags(s: string): string {
  return decodeEntities(s.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Registrable-ish domain: last two labels, or three for e.g. "gov.uk", "co.nz". */
export function baseDomain(host: string): string {
  const parts = host.toLowerCase().replace(/^www\./, '').split('.');
  const two = parts.slice(-2).join('.');
  const secondLevel = new Set(['gov.uk', 'co.uk', 'org.uk', 'gov.au', 'com.au', 'co.nz', 'govt.nz', 'gov.br', 'gov.in', 'gv.at', 'gob.es', 'gob.mx', 'gouv.fr', 'gov.it']);
  return secondLevel.has(two) && parts.length >= 3 ? parts.slice(-3).join('.') : two;
}

function hostOf(url: string): string | null {
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url);
  return m ? m[1].toLowerCase() : null;
}

function resolveUrl(href: string, base: string): string | null {
  try {
    const u = new URL(href, base);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

/** All <a href> links on the page that stay on the town's own domain. */
export function extractLinks(html: string, pageUrl: string): FoundLink[] {
  const domain = baseDomain(hostOf(pageUrl) ?? '');
  const out = new Map<string, FoundLink>();
  const re = /<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = re.exec(html)) && count++ < 3000) {
    const href = decodeEntities((m[1] ?? m[2] ?? '').trim());
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue;
    const url = resolveUrl(href, pageUrl);
    if (!url) continue;
    const h = hostOf(url);
    if (!h || baseDomain(h) !== domain) continue;
    if (/\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?)(\?|$)/i.test(url)) continue;
    const text = stripTags(m[3]).slice(0, 120);
    const titleAttr = /(?:title|aria-label)\s*=\s*"([^"]*)"/i.exec(m[0])?.[1] ?? '';
    const score = scoreLinkText(`${text} ${titleAttr}`, url);
    const prev = out.get(url);
    if (!prev || prev.score < score) out.set(url, { url: url.startsWith('http:') ? url.replace(/^http:/, 'https:') : url, text: text || titleAttr, score });
  }
  return [...out.values()];
}

export function scoreEmail(email: string, siteDomain: string): number {
  const e = email.toLowerCase();
  if (EMAIL_BAD.some((b) => e.includes(b))) return -1;
  const [local, domain] = e.split('@');
  let score = 0;
  if (domain && baseDomain(domain) === siteDomain) score += 5;
  for (const g of EMAIL_GOOD) if (local.includes(g)) score += ['info', 'contact', 'kontakt', 'service'].includes(g) ? 1 : 4;
  return score;
}

/** Email addresses from mailto links and plain text, scored for road-damage relevance. */
export function extractEmails(html: string, siteDomain: string): FoundEmail[] {
  const found = new Set<string>();
  const decoded = html.replace(/&#64;|&#x40;|\[at\]|\(at\)/gi, '@').replace(/&#46;|\[dot\]|\(dot\)/gi, '.');
  const re = /(?:mailto:)?([a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24})/gi;
  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = re.exec(decoded)) && count++ < 500) {
    const e = m[1].toLowerCase().replace(/\.$/, '');
    if (/\.(png|jpe?g|gif|svg|webp|css|js)$/.test(e)) continue;
    found.add(e);
  }
  return [...found].map((email) => ({ email, score: scoreEmail(email, siteDomain) })).filter((e) => e.score >= 0);
}

type Fetcher = (url: string) => Promise<string>;

async function defaultFetcher(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { Accept: 'text/html' }, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return text.slice(0, 1_500_000);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Scan the home page, then up to `maxPages` of the best-scoring linked pages.
 * Typical cost: 3–5 page loads from the town's own server.
 */
export async function scanOfficialSite(siteUrl: string, fetcher: Fetcher = defaultFetcher, maxPages = 6): Promise<SiteScanResult> {
  const start = resolveUrl(siteUrl, siteUrl);
  if (!start) throw new Error('Invalid website address.');
  const domain = baseDomain(hostOf(start) ?? '');
  const links = new Map<string, FoundLink>();
  const emails = new Map<string, FoundEmail>();
  const visited = new Set<string>();

  const visit = async (url: string) => {
    visited.add(url);
    const html = await fetcher(url);
    for (const l of extractLinks(html, url)) {
      const prev = links.get(l.url);
      if (!prev || prev.score < l.score) links.set(l.url, l);
    }
    for (const e of extractEmails(html, domain)) {
      const prev = emails.get(e.email);
      if (!prev || prev.score < e.score) emails.set(e.email, e);
    }
  };

  await visit(start);
  for (let i = 0; i < maxPages; i++) {
    // Follow the most promising page; contact pages get a boost because they often list emails.
    const rank = (l: FoundLink) => l.score + (isContactLink(l) ? 4 : 0);
    const next = [...links.values()].filter((l) => l.score > 0 && !visited.has(l.url)).sort((a, b) => rank(b) - rank(a))[0];
    if (!next) break;
    await visit(next.url).catch(() => undefined);
  }

  const all = [...links.values()].sort((a, b) => b.score - a.score);
  return {
    site: start,
    reportLinks: all.filter((l) => l.score >= 10).slice(0, 3),
    roadPages: all.filter((l) => l.score >= 6 && l.score < 10).slice(0, 2),
    contactPage: all.filter((l) => l.score >= 0 && isContactLink(l)).sort((a, b) => (b.text.length > 0 ? 1 : 0) - (a.text.length > 0 ? 1 : 0))[0],
    emails: [...emails.values()].filter((e) => e.score >= 5).sort((a, b) => b.score - a.score).slice(0, 3),
    pagesScanned: visited.size,
  };
}
