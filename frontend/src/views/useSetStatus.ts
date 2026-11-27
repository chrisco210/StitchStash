import type { Pattern, Status } from '../lib/types';
import { useLibraryStore } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

/** Moves a pattern to a new status, with the matching toast. */
export function useSetStatus() {
  const library = useLibraryStore();
  const toast = useToast();
  return (p: Pattern, status: Status) => {
    library.save(p.id, { ...p, status });
    toast(
      status === 'Finished'
        ? `“${p.name}” marked finished — congrats!`
        : status === 'Needs finishing'
          ? `“${p.name}” is stitched — on to finishing`
          : `“${p.name}” is on the needle`,
    );
  };
}
