import { baseDomain, decodeEntities, extractEmails, extractLinks, scanOfficialSite, scoreLinkText } from '../services/siteScan';

// Fixtures modelled on real council sites checked in December 2026.
const pages: Record<string, string> = {
  'https://www.camden.gov.uk/': `
    <a href="/roads-and-travel">Roads and travel</a>
    <a href="/report-a-housing-repair">Report a housing repair</a>
    <a href="/report-a-problem-with-our-website">Report a problem with our website</a>
    <a href="/contact-camden">Contact Camden</a>
    <a href="https://evil.example/report-pothole">Report a pothole elsewhere</a>`,
  'https://www.camden.gov.uk/roads-and-travel': `
    <a href="/report-street-issue">Report a street problem</a>
    <a href="https://fixmystreet.camden.gov.uk/">Report a problem</a>
    <a href="/highway-searches">Highway searches</a>`,
  'https://www.camden.gov.uk/contact-camden': `<p>Write to <a href="mailto:highways@camden.gov.uk">highways@camden.gov.uk</a> or noreply@camden.gov.uk</p>`,
};
const fakeFetch = async (url: string) => {
  if (!(url in pages)) throw new Error('404');
  return pages[url];
};

describe('scanOfficialSite', () => {
  it('finds the street problem page and the roads email, ignoring website-bug and foreign links', async () => {
    const r = await scanOfficialSite('https://www.camden.gov.uk/', fakeFetch);
    expect(r.reportLinks[0].url).toBe('https://www.camden.gov.uk/report-street-issue');
    expect(r.reportLinks.map((l) => l.url)).not.toContain('https://www.camden.gov.uk/report-a-problem-with-our-website');
    expect(r.reportLinks.map((l) => l.url).some((u) => u.includes('evil.example'))).toBe(false);
    expect(r.emails[0].email).toBe('highways@camden.gov.uk');
    expect(r.emails.map((e) => e.email)).not.toContain('noreply@camden.gov.uk');
    expect(r.contactPage?.url).toBe('https://www.camden.gov.uk/contact-camden');
    expect(r.pagesScanned).toBeGreaterThanOrEqual(3);
  });
});

describe('link scoring', () => {
  it('scores reporting pages in several languages', () => {
    expect(scoreLinkText('Schaden melden', 'https://x.ch/a')).toBeGreaterThanOrEqual(10);
    expect(scoreLinkText('Signaler un problème sur la voirie', 'https://x.fr/a')).toBeGreaterThanOrEqual(10);
    expect(scoreLinkText('Segnalazioni', 'https://x.it/a')).toBeGreaterThanOrEqual(10);
    expect(scoreLinkText('Melding openbare ruimte', 'https://x.nl/a')).toBeGreaterThanOrEqual(10);
  });
  it('does not match short words inside other words', () => {
    expect(scoreLinkText('February newsletter', 'https://x.pt/a')).toBeLessThan(3);
    expect(scoreLinkText('Jetzt anmelden', 'https://x.ch/a')).toBe(0);
  });
  it('penalises website and housing problems', () => {
    expect(scoreLinkText('Report a problem with our website', 'https://x/a')).toBeLessThan(0);
  });
});

describe('helpers', () => {
  it('decodes HTML entities', () => {
    expect(decodeEntities('Extinction de l&rsquo;&eacute;clairage &amp; voirie &#233;')).toBe('Extinction de l’éclairage & voirie é');
  });
  it('knows registrable domains', () => {
    expect(baseDomain('www.camden.gov.uk')).toBe('camden.gov.uk');
    expect(baseDomain('fixmystreet.camden.gov.uk')).toBe('camden.gov.uk');
    expect(baseDomain('www.uster.ch')).toBe('uster.ch');
  });
  it('extracts obfuscated emails and drops images', () => {
    const e = extractEmails('tiefbau(at)uster.ch logo@2x.png info&#64;uster.ch', 'uster.ch').map((x) => x.email);
    expect(e).toEqual(['tiefbau@uster.ch', 'info@uster.ch']);
  });
  it('keeps only same-site links with readable text', () => {
    const l = extractLinks('<a href="/strassen" title="Strassen">Strassen &amp; Pl&auml;tze</a><a href="https://other.ch/x">x</a>', 'https://www.uster.ch/');
    expect(l).toHaveLength(1);
    expect(l[0].text).toBe('Strassen & Plätze');
  });
});
