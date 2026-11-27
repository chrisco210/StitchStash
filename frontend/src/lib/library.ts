// The in-memory library plus its sync with the backend store. React reads it
// through useSyncExternalStore (see state/LibraryContext.tsx).
import type { Backend } from './backend';
import type { Doc, DocData } from './types';

export const NOTES = {
  signIn: 'Sign in to save your library. Anything added now disappears when you leave.',
  noUploads: 'File uploads aren’t available in this view — you can still track patterns and threads.',
  unreachable: 'Your library can’t be reached yet — check your connection.',
  loadFailed: 'Your library couldn’t load right now. Reopen the page later.',
};

const KINDS = new Set(['pattern', 'thread', 'folder']);

export interface LibraryState {
  items: ReadonlyMap<string, Doc>;
  note: string;
}

export class Library {
  private state: LibraryState = { items: new Map(), note: '' };
  private listeners = new Set<() => void>();
  // One write at a time per document, so a slow save can't land after a newer one.
  private queues = new Map<string, Promise<unknown>>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  readonly backend: Backend;
  private toast: (msg: string) => void;

  constructor(backend: Backend, toast: (msg: string) => void) {
    this.backend = backend;
    this.toast = toast;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  get(id: string) {
    return this.state.items.get(id);
  }

  private update(patch: Partial<LibraryState>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  private setLocal(id: string, data: DocData) {
    const items = new Map(this.state.items);
    items.set(id, { ...data, id } as Doc);
    this.update({ items });
  }

  private enqueue(id: string, write: () => Promise<unknown>, onError: (e: unknown) => void) {
    const prev = this.queues.get(id) || Promise.resolve();
    const next = prev.then(write).catch(onError);
    this.queues.set(id, next);
    return next.then(() => {});
  }

  save(id: string, data: DocData): Promise<void> {
    this.setLocal(id, data);
    const store = this.backend.store;
    if (!store) return Promise.resolve();
    return this.enqueue(
      id,
      () => {
        const body = { ...data } as DocData & { id?: string };
        delete body.id;
        return store.set(id, body);
      },
      (e) =>
        this.toast(
          (e as { code?: string })?.code === 'quota_exceeded'
            ? 'Storage is full — delete something first'
            : 'Could not save — check your connection',
        ),
    );
  }

  remove(id: string) {
    const items = new Map(this.state.items);
    items.delete(id);
    this.update({ items });
    const store = this.backend.store;
    if (store) void this.enqueue(id, () => store.delete(id), () => this.toast('Could not delete'));
  }

  /** Saves after 700 ms of no further changes. Used by the stash +/- buttons. */
  saveSoon(id: string, data: DocData) {
    this.setLocal(id, data);
    clearTimeout(this.timers.get(id));
    this.timers.set(
      id,
      setTimeout(() => {
        this.timers.delete(id);
        const latest = this.state.items.get(id);
        if (latest) void this.save(id, latest);
      }, 700),
    );
  }

  /** Starts live sync with the store. Returns a function that stops it. */
  connect(): () => void {
    const { store, assets } = this.backend;
    if (!store) {
      this.update({ note: NOTES.signIn });
      return () => {};
    }
    if (!assets) this.update({ note: NOTES.noUploads });
    const slow = setTimeout(() => this.update({ note: NOTES.unreachable }), 10000);
    const stop = store.subscribe(
      (docs) => {
        clearTimeout(slow);
        const items = new Map<string, Doc>();
        for (const d of docs) if (d && KINDS.has(d.kind)) items.set(d.id, d);
        // A debounced change that hasn't been written yet wins over the server copy.
        for (const id of this.timers.keys()) {
          const local = this.state.items.get(id);
          if (local) items.set(id, local);
        }
        this.update(assets ? { items, note: '' } : { items });
      },
      () => {
        clearTimeout(slow);
        this.update({ note: NOTES.loadFailed });
      },
    );
    return () => {
      clearTimeout(slow);
      stop();
    };
  }
}
