// The services the app needs from a backend. Each one is optional: the UI
// hides or disables features whose service is null, so the new backend can
// bring them back one at a time (see "Where the old backend plugs in" in
// the README).
import type { Doc, DocData } from './types';

export interface DocStore {
  /** Calls `onDocs` with every document now and after each change. Returns an unsubscribe function. */
  subscribe(onDocs: (docs: Doc[]) => void, onError: (err: unknown) => void): () => void;
  set(id: string, data: DocData): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface AssetStore {
  upload(file: Blob): Promise<{ id: string; contentType?: string }>;
  delete(id: string): Promise<void>;
}

export interface Sampler {
  limits(): Promise<{ images?: { maxCount?: number } }>;
  /** Sends the prompt to Claude and returns the parsed JSON reply. Errors carry a `code`. */
  json(prompt: string, opts: { signal: AbortSignal; images?: Blob[] }): Promise<unknown>;
}

export interface Backend {
  store: DocStore | null;
  assets: AssetStore | null;
  sampler: Sampler | null;
  fileUrl(assetId: string): string;
}

/** No services: nothing is saved. Used until the new backend exists. */
export const offlineBackend = (): Backend => ({
  store: null,
  assets: null,
  sampler: null,
  fileUrl: (id) => (id ? '/_blob/' + encodeURIComponent(id) : ''),
});

/**
 * An in-memory backend with a live store. Tests use it, and it is handy for
 * running the UI locally. Uploaded files get object URLs.
 */
export function memoryBackend(opts: { docs?: Doc[]; assets?: boolean; sampler?: Sampler | null } = {}) {
  const docs = new Map<string, Doc>((opts.docs || []).map((d) => [d.id, d]));
  const files = new Map<string, Blob>();
  const urls = new Map<string, string>();
  const listeners = new Set<(docs: Doc[]) => void>();
  const emit = () => {
    const all = [...docs.values()];
    for (const l of listeners) l(all);
  };
  let n = 0;
  const backend: Backend = {
    store: {
      subscribe(onDocs) {
        listeners.add(onDocs);
        onDocs([...docs.values()]);
        return () => listeners.delete(onDocs);
      },
      async set(id, data) {
        docs.set(id, { ...data, id } as Doc);
        emit();
      },
      async delete(id) {
        docs.delete(id);
        emit();
      },
    },
    assets:
      opts.assets === false
        ? null
        : {
            async upload(file) {
              const id = 'a' + ++n;
              files.set(id, file);
              return { id, contentType: file.type };
            },
            async delete(id) {
              files.delete(id);
            },
          },
    sampler: opts.sampler ?? null,
    fileUrl(id) {
      if (!id) return '';
      if (!urls.has(id)) {
        const f = files.get(id);
        urls.set(id, f && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(f) : '/_blob/' + id);
      }
      return urls.get(id)!;
    },
  };
  return { backend, docs, files };
}
