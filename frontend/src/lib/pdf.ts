// pdf.js loads on demand from cdnjs, as in the original app.
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';

interface PdfViewport {
  width: number;
  height: number;
}
interface PdfPage {
  getViewport(o: { scale: number }): PdfViewport;
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }): { promise: Promise<void> };
  getTextContent(): Promise<{ items: { str: string; hasEOL?: boolean }[] }>;
}
export interface PdfDoc {
  numPages: number;
  getPage(i: number): Promise<PdfPage>;
}
interface PdfLib {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(o: { data: Uint8Array; isEvalSupported: boolean }): { promise: Promise<PdfDoc> };
}

declare global {
  interface Window {
    pdfjsLib?: PdfLib;
  }
}

const loadScript = (src: string) =>
  new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject({ code: 'pdf_lib' });
    document.head.append(s);
  });

async function pdfjs(): Promise<PdfLib> {
  if (window.pdfjsLib) return window.pdfjsLib;
  // Loading the worker script first runs pdf.js on the page itself (no separate worker).
  await loadScript(PDFJS + 'pdf.worker.min.js');
  await loadScript(PDFJS + 'pdf.min.js');
  const lib = window.pdfjsLib!;
  lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
  return lib;
}

/** Opens a PDF. Throws `{code: 'pdf_lib'}` if pdf.js can't load and `{code: 'pdf'}` if the file can't be read. */
export async function openPdf(blob: Blob): Promise<PdfDoc> {
  const lib = await pdfjs();
  try {
    return await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
  } catch {
    throw { code: 'pdf' };
  }
}

/** Renders page `i` as a JPEG of at most 1800 px on the long side. */
export async function renderPage(doc: PdfDoc, i: number): Promise<Blob | null> {
  const pg = await doc.getPage(i);
  const v1 = pg.getViewport({ scale: 1 });
  const vp = pg.getViewport({ scale: Math.min(3, 1800 / Math.max(v1.width, v1.height)) });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width);
  c.height = Math.round(vp.height);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await pg.render({ canvasContext: ctx, viewport: vp }).promise;
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
}

export async function pageText(doc: PdfDoc, i: number): Promise<string> {
  const tc = await (await doc.getPage(i)).getTextContent();
  return tc.items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+/g, ' ');
}
