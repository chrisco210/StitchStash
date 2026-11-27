import { describe, expect, it, vi } from 'vitest';
import { buildPrompt, mergeSuggestions, readThreads } from './readThreads';

describe('mergeSuggestions', () => {
  it('accepts a {threads: [...]} reply and cleans up each entry', () => {
    const { rows, added } = mergeSuggestions([], { threads: [{ brand: ' DMC ', code: 310, qty: '2.6' }, { brand: 'A', code: 'B', qty: -3 }] });
    expect(added).toBe(2);
    expect(rows).toEqual([
      { brand: 'DMC', code: '310', name: '', qty: 3, _new: true },
      { brand: 'A', code: 'B', name: '', qty: 1, _new: true },
    ]);
  });

  it('drops blank editor rows and reports when nothing was found', () => {
    const blank = { brand: '', code: '', name: '', qty: 1 };
    expect(mergeSuggestions([blank], 'not a list')).toEqual({ rows: [], added: 0, message: 'Claude didn’t find any threads in this file.' });
  });

  it('says when every thread is already listed', () => {
    const row = { brand: 'DMC', code: '310', name: '', qty: 1 };
    expect(mergeSuggestions([row], [{ brand: 'dmc', code: '310' }]).message).toBe('Every thread Claude found is already listed.');
  });
});

describe('buildPrompt', () => {
  it('mentions attached images and the extracted text', () => {
    const p = buildPrompt({ fileName: '', brands: [], imageCount: 2, text: 'DMC 310' });
    expect(p).toContain('2 page image(s) of the pattern are attached');
    expect(p).toContain('Text extracted from the PDF:\nDMC 310');
    expect(p).not.toContain('spell the brand');
  });
});

describe('readThreads', () => {
  const base = { brands: [], signal: new AbortController().signal, onStatus: () => {} };

  it('needs image support to read a photo', async () => {
    const sampler = { limits: async () => ({}), json: vi.fn() };
    const res = await readThreads({ ...base, sampler, blob: new Blob(['x']), type: 'image/png', name: 'a.png' });
    expect(res).toEqual({ message: 'Reading photos isn’t available in this view.' });
    expect(sampler.json).not.toHaveBeenCalled();
  });

  it('rejects files that are neither PDFs nor images', async () => {
    const sampler = { limits: async () => ({ images: { maxCount: 6 } }), json: vi.fn() };
    const res = await readThreads({ ...base, sampler, blob: new Blob(['x']), type: 'text/plain', name: 'a.txt' });
    expect(res).toEqual({ message: 'Use a PDF or a photo of the stitch guide.' });
  });
});
