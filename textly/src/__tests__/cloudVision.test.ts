import { buildCloudRequest, parseCloudResponse, toCloudHints } from '../services/cloudVision';

describe('cloud vision', () => {
  it('asks for document text detection with optional hints', () => {
    const body = buildCloudRequest('AAA', ['de']);
    expect(body.requests[0].features[0].type).toBe('DOCUMENT_TEXT_DETECTION');
    expect(body.requests[0]).toMatchObject({ imageContext: { languageHints: ['de'] } });
    expect(buildCloudRequest('AAA').requests[0]).not.toHaveProperty('imageContext');
  });

  it('reads full text and surfaces errors', () => {
    expect(parseCloudResponse({ responses: [{ fullTextAnnotation: { text: 'Hallo\nWelt' } }] })).toBe('Hallo\nWelt');
    expect(parseCloudResponse({ responses: [{}] })).toBe('');
    expect(() => parseCloudResponse({ error: { message: 'API key not valid' } })).toThrow('API key not valid');
    expect(() => parseCloudResponse({ responses: [{ error: { message: 'Bad image' } }] })).toThrow('Bad image');
  });

  it('converts Vision codes to language hints', () => {
    expect(toCloudHints(['de-DE', 'zh-Hant', 'vi-VT'])).toEqual(['de', 'zh-Hant', 'vi']);
  });
});
