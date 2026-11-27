import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Backend } from '../lib/backend';
import { fid, stashMap } from '../lib/domain';
import { Library } from '../lib/library';
import type { Folder, Pattern, Thread } from '../lib/types';
import { useToast } from './Toast';

const LibraryContext = createContext<Library | null>(null);

export function LibraryProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const toast = useToast();
  const [library] = useState(() => new Library(backend, toast));
  useEffect(() => library.connect(), [library]);
  return <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>;
}

export function useLibraryStore() {
  const lib = useContext(LibraryContext);
  if (!lib) throw new Error('useLibraryStore needs a LibraryProvider');
  return lib;
}

/** The library contents plus the lists the views derive from them. */
export function useLibrary() {
  const library = useLibraryStore();
  const { items, note } = useSyncExternalStore(library.subscribe, library.getState);
  const derived = useMemo(() => {
    const all = [...items.values()];
    const patterns = all.filter((d): d is Pattern => d.kind === 'pattern');
    const threads = all.filter((d): d is Thread => d.kind === 'thread');
    return { patterns, threads, stash: stashMap(threads) };
  }, [items]);
  return {
    library,
    backend: library.backend,
    items,
    note,
    ...derived,
    folderMeta: (k: string) => items.get(fid(k)) as Folder | undefined,
  };
}

export const useFileUrl = () => useLibraryStore().backend.fileUrl;
