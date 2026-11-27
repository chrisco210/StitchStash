import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Library, NOTES } from './library';
import type { Backend, DocStore } from './backend';
import { offlineBackend } from './backend';
import type { Doc, Thread } from './types';

const thread = (id: string, qty = 1): Thread => ({ id, kind: 'thread', brand: 'DMC', code: id, qty });

function fakeStore() {
  let onDocs: (docs: Doc[]) => void = () => {};
  let onError: (e: unknown) => void = () => {};
  const store = {
    subscribe: vi.fn((d: (docs: Doc[]) => void, e: (e: unknown) => void) => {
      onDocs = d;
      onError = e;
      return () => {};
    }),
    set: vi.fn<DocStore['set']>(async () => {}),
    delete: vi.fn<DocStore['delete']>(async () => {}),
  };
  return { store, push: (docs: Doc[]) => onDocs(docs), fail: (e: unknown) => onError(e) };
}

const backendWith = (store: DocStore | null, assets = true): Backend => ({
  ...offlineBackend(),
  store,
  assets: assets ? { upload: vi.fn(), delete: vi.fn() } : null,
});

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Library writes', () => {
  it('updates state at once and writes the document without its id', async () => {
    const { store } = fakeStore();
    const lib = new Library(backendWith(store), vi.fn());
    const listener = vi.fn();
    lib.subscribe(listener);
    lib.save('t1', { kind: 'thread', brand: 'DMC', code: '310', qty: 2 });
    expect(lib.getState().items.get('t1')).toMatchObject({ id: 't1', qty: 2 });
    expect(listener).toHaveBeenCalled();
    await flush();
    expect(store.set).toHaveBeenCalledWith('t1', { kind: 'thread', brand: 'DMC', code: '310', qty: 2 });
  });

  it('runs writes to the same document one at a time, in order', async () => {
    const { store } = fakeStore();
    const order: string[] = [];
    let release!: () => void;
    store.set.mockImplementationOnce(
      () =>
        new Promise<void>((r) => {
          order.push('first start');
          release = () => {
            order.push('first end');
            r();
          };
        }),
    );
    store.set.mockImplementationOnce(async () => {
      order.push('second');
    });
    const lib = new Library(backendWith(store), vi.fn());
    lib.save('t1', thread('t1', 1));
    lib.save('t1', thread('t1', 2));
    await flush();
    expect(order).toEqual(['first start']);
    release();
    await flush();
    expect(order).toEqual(['first start', 'first end', 'second']);
  });

  it('toasts when a save fails, with a special message for a full store', async () => {
    const { store } = fakeStore();
    store.set.mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce({ code: 'quota_exceeded' });
    const toast = vi.fn();
    const lib = new Library(backendWith(store), toast);
    lib.save('a', thread('a'));
    lib.save('b', thread('b'));
    await flush();
    expect(toast).toHaveBeenCalledWith('Could not save — check your connection');
    expect(toast).toHaveBeenCalledWith('Storage is full — delete something first');
  });

  it('removes documents and toasts when the delete fails', async () => {
    const { store } = fakeStore();
    store.delete.mockRejectedValueOnce(new Error('x'));
    const toast = vi.fn();
    const lib = new Library(backendWith(store), toast);
    lib.save('a', thread('a'));
    lib.remove('a');
    expect(lib.getState().items.has('a')).toBe(false);
    await flush();
    expect(store.delete).toHaveBeenCalledWith('a');
    expect(toast).toHaveBeenCalledWith('Could not delete');
  });

  it('keeps changes in memory when there is no store', () => {
    const lib = new Library(offlineBackend(), vi.fn());
    lib.save('a', thread('a'));
    expect(lib.getState().items.get('a')).toMatchObject({ id: 'a' });
  });
});

describe('Library.saveSoon', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('writes once with the latest value after 700 ms', async () => {
    const { store } = fakeStore();
    const lib = new Library(backendWith(store), vi.fn());
    lib.saveSoon('t1', thread('t1', 1));
    lib.saveSoon('t1', thread('t1', 2));
    expect(lib.getState().items.get('t1')).toMatchObject({ qty: 2 });
    await vi.advanceTimersByTimeAsync(699);
    expect(store.set).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(store.set).toHaveBeenCalledTimes(1);
    expect(store.set).toHaveBeenCalledWith('t1', expect.objectContaining({ qty: 2 }));
  });

  it('keeps a pending local change when a snapshot arrives', async () => {
    const { store, push } = fakeStore();
    const lib = new Library(backendWith(store), vi.fn());
    lib.connect();
    lib.saveSoon('t1', thread('t1', 5));
    push([thread('t1', 1), thread('t2', 1)]);
    expect(lib.getState().items.get('t1')).toMatchObject({ qty: 5 });
    expect(lib.getState().items.get('t2')).toBeDefined();
  });
});

describe('Library.connect', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('warns that nothing is saved without a store', () => {
    const lib = new Library(offlineBackend(), vi.fn());
    lib.connect();
    expect(lib.getState().note).toBe(NOTES.signIn);
  });

  it('loads documents of known kinds and clears the note', () => {
    const { store, push } = fakeStore();
    const lib = new Library(backendWith(store), vi.fn());
    lib.connect();
    push([thread('t1'), { id: 'x', kind: 'mystery' } as unknown as Doc]);
    expect([...lib.getState().items.keys()]).toEqual(['t1']);
    expect(lib.getState().note).toBe('');
  });

  it('keeps the uploads note when there is no asset store', () => {
    const { store, push } = fakeStore();
    const lib = new Library(backendWith(store, false), vi.fn());
    lib.connect();
    push([]);
    expect(lib.getState().note).toBe(NOTES.noUploads);
  });

  it('shows a note when the library is slow or fails to load', () => {
    const slow = fakeStore();
    const a = new Library(backendWith(slow.store), vi.fn());
    a.connect();
    vi.advanceTimersByTime(10000);
    expect(a.getState().note).toBe(NOTES.unreachable);

    const broken = fakeStore();
    const b = new Library(backendWith(broken.store), vi.fn());
    b.connect();
    broken.fail(new Error('nope'));
    expect(b.getState().note).toBe(NOTES.loadFailed);
  });
});
