// "Read threads from pattern": pull text and page images out of the pattern
// file, ask Claude for the thread list, and merge it into the editor rows.
import type { Sampler } from './backend';
import { isPdf, key } from './domain';
import { openPdf, pageText, renderPage, type PdfDoc } from './pdf';

export interface EditorRow {
  brand: string;
  code: string;
  name: string;
  qty: number | string;
  /** Added by Claude and not yet saved; outlined in teal. */
  _new?: boolean;
}

export const READ_INTRO = 'Claude reads the stitch guide and fills in the thread list for you to check.';

export const READ_ERRORS: Record<string, string> = {
  not_granted: 'Claude isn’t allowed for this page. Reopen it and choose Allow to use this.',
  sampling_disabled: 'Claude isn’t available on this account.',
  rate_limited: 'You’ve hit a usage limit or Claude is busy. Try again in a little while.',
  invalid_json: 'Claude couldn’t turn that into a thread list. Try again.',
  empty_completion: 'Claude couldn’t find a thread list. Try again.',
  image_rejected: 'That image couldn’t be read. Try a clearer photo.',
  prompt_too_large: 'That pattern is too long to read in one go.',
  pdf_lib: 'The PDF reader couldn’t load. Check your connection.',
  fetch: 'Couldn’t open the saved file. Choose the file again above, then retry.',
  pdf: 'That PDF couldn’t be opened. If it’s password-protected, save an unlocked copy.',
  session_expired: 'Sign in again, then retry.',
  cancelled: 'Stopped.',
};
export const READ_FALLBACK = 'Something went wrong reading the pattern. Try again.';

/** Words that suggest a page holds the thread list. Those pages are sent as images first. */
const THREAD_WORDS = /dmc|silk|thread|fib|floss|kreinik|braid|wool|pearl|perle|appleton|splendor|neon|ivory|planet|vineyard|colou?r|stitch guide|#\s?\d/gi;

export function buildPrompt(opts: { fileName: string; brands: string[]; imageCount: number; text: string }) {
  const { fileName, brands, imageCount, text } = opts;
  return `You are reading a needlepoint pattern or stitch guide${fileName ? ` ("${fileName}")` : ''}. List every thread or fiber it calls for.
Reply with only a JSON array of objects: {"brand": string, "code": string, "name": string, "qty": number}.
- brand: the maker and fiber line as written, e.g. "DMC Pearl Cotton #5", "Silk & Ivory", "Kreinik #12 Braid", "Rainbow Gallery Neon Rays".${brands.length ? `\n- When a thread is one of these brands, spell the brand exactly like this: ${brands.join('; ')}.` : ''}
- code: the color number exactly as written (keep leading zeros and letters).
- name: the color name, or briefly where it is used if no color name is given.
- qty: number of cards, skeins or spools called for; 1 if not stated.
- One entry per distinct brand + color number; add up quantities for repeats. Ignore canvas, needles and other supplies.
- If the pattern lists no threads, reply [].
Example: [{"brand":"Silk & Ivory","code":"01","name":"Snow","qty":1}]
${imageCount ? `${imageCount} page image(s) of the pattern are attached; read color keys and legends in them.\n` : ''}${text ? `\nText extracted from the PDF:\n${text}` : ''}`;
}

/** Adds Claude's threads to the rows, skipping blanks and ones already listed. */
export function mergeSuggestions(rows: EditorRow[], reply: unknown) {
  const r = reply as { threads?: unknown } | unknown[];
  const list = (Array.isArray(r) ? r : Array.isArray((r as { threads?: unknown })?.threads) ? ((r as { threads: unknown[] }).threads) : [])
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  const out = rows.filter((x) => x.brand || x.code || x.name);
  const have = new Set(out.map((x) => key(x.brand, x.code)));
  let added = 0;
  for (const x of list) {
    const row: EditorRow = {
      brand: String(x.brand ?? '').trim().slice(0, 80),
      code: String(x.code ?? '').trim().slice(0, 40),
      name: String(x.name ?? '').trim().slice(0, 120),
      qty: Math.max(1, Math.round(+(x.qty as number)) || 1),
      _new: true,
    };
    if (!row.brand && !row.code) continue;
    const k = key(row.brand, row.code);
    if (have.has(k)) continue;
    have.add(k);
    out.push(row);
    added++;
  }
  const message = !list.length
    ? 'Claude didn’t find any threads in this file.'
    : added
      ? `Added ${added} thread${added > 1 ? 's' : ''} (outlined in teal). Check them against the pattern, then Save pattern.`
      : 'Every thread Claude found is already listed.';
  return { rows: out, added, message };
}

export interface ReadInput {
  blob: Blob;
  type: string;
  name: string;
  brands: string[];
  sampler: Sampler;
  signal: AbortSignal;
  onStatus: (msg: string) => void;
}

/**
 * Returns Claude's reply, or a `message` when there is nothing to send.
 * Throws `{code}` errors; READ_ERRORS has the text for each code.
 */
export async function readThreads(input: ReadInput): Promise<{ reply?: unknown; message?: string }> {
  const { blob, type, name, brands, sampler, signal, onStatus } = input;
  const check = () => {
    if (signal.aborted) throw { code: 'cancelled' };
  };
  const lim = await sampler.limits().catch(() => null);
  const maxImg = lim?.images?.maxCount || 0;
  let text = '';
  let images: Blob[] = [];
  if (isPdf(type, name)) {
    onStatus('Reading the PDF…');
    const doc: PdfDoc = await openPdf(blob);
    const pages: { i: number; t: string; score: number }[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
      check();
      const t = await pageText(doc, i);
      pages.push({ i, t, score: (t.match(THREAD_WORDS) || []).length });
    }
    text = pages.map((x) => `--- Page ${x.i} ---\n${x.t.trim()}`).join('\n').slice(0, 150000);
    const hasText = text.replace(/\s|---|Page \d+/g, '').length > 300;
    if (maxImg) {
      const n = Math.min(maxImg, hasText ? 3 : 6);
      const pick = [...pages].sort((a, b) => b.score - a.score || a.i - b.i).slice(0, n).sort((a, b) => a.i - b.i);
      for (const x of pick) {
        check();
        onStatus(`Looking at page ${x.i}…`);
        const img = await renderPage(doc, x.i);
        if (img) images.push(img);
      }
    }
    if (!hasText && !images.length) return { message: 'This PDF has no readable text and images can’t be sent from here.' };
  } else if (/^image\//.test(type || blob.type)) {
    if (!maxImg) return { message: 'Reading photos isn’t available in this view.' };
    images = [blob];
  } else {
    return { message: 'Use a PDF or a photo of the stitch guide.' };
  }
  const prompt = buildPrompt({ fileName: name, brands, imageCount: images.length, text });
  onStatus('Claude is reading the thread list… this can take up to a minute.');
  const reply = await sampler.json(prompt, { signal, ...(images.length ? { images } : {}) });
  return { reply };
}
