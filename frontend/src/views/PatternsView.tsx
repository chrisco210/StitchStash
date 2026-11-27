import { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { FolderCard } from '../components/FolderCard';
import { PatternCard, PatternGrid } from '../components/PatternCard';
import { SearchBox } from '../components/SearchBox';
import { SegmentedControl } from '../components/SegmentedControl';
import { StatusSelect } from '../components/StatusSelect';
import { FolderImageDialog } from '../dialogs/FolderImageDialog';
import { RenameFolderDialog } from '../dialogs/RenameFolderDialog';
import { comparePatterns, groupFolders, matchesPattern } from '../lib/domain';
import type { Pattern } from '../lib/types';
import { useLibrary } from '../state/LibraryContext';
import type { OpenPattern } from './types';

type Mode = 'folders' | 'all';
const MODE_KEY = 'pmode';

const loadMode = (): Mode => {
  try {
    return localStorage.getItem(MODE_KEY) === 'all' ? 'all' : 'folders';
  } catch {
    return 'folders';
  }
};

/** The pattern library, browsed by designer folder or as one list. */
export function PatternsView({ onOpenPattern }: { onOpenPattern: OpenPattern }) {
  const { patterns, stash, backend, folderMeta } = useLibrary();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [mode, setMode] = useState<Mode>(loadMode);
  const [folderKey, setFolderKey] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [imageFor, setImageFor] = useState<string | null>(null);

  const folders = useMemo(() => groupFolders(patterns), [patterns]);
  // A folder disappears when its last pattern is deleted or renamed away.
  const current = mode === 'folders' && folderKey != null && folders.has(folderKey) ? folderKey : null;
  const q = query.trim().toLowerCase();
  const match = (p: Pattern) => matchesPattern(p, q, status);
  const canEditImages = !!backend.assets;

  const changeMode = (m: Mode) => {
    setMode(m);
    setFolderKey(null);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      // Private browsing can block storage; the mode just won't be remembered.
    }
  };
  const add = () => onOpenPattern(undefined, current ? folders.get(current)!.name : '');
  const grid = (list: Pattern[]) => (
    <PatternGrid>
      {list.map((p) => (
        <PatternCard key={p.id} pattern={p} stash={stash} onOpen={onOpenPattern} />
      ))}
    </PatternGrid>
  );

  let body;
  if (!patterns.length) {
    body = (
      <EmptyState
        title="Your pattern library is empty"
        action={
          <button className="pri" onClick={add}>
            + Add pattern
          </button>
        }
      >
        Add your first canvas or chart — upload the PDF or a photo, then list the threads it calls for.
      </EmptyState>
    );
  } else if (current != null) {
    const f = folders.get(current)!;
    const shown = f.list.filter(match).sort(comparePatterns);
    body = (
      <>
        <div className="crumb">
          <button className="ghost sm" onClick={() => setFolderKey(null)}>
            ← All designers
          </button>
          <h2>{f.name}</h2>
          <span className="meta">
            {f.list.length} pattern{f.list.length > 1 ? 's' : ''}
          </span>
          {current && (
            <button className="ghost sm" onClick={() => setRenaming(true)}>
              Rename folder
            </button>
          )}
          {canEditImages && (
            <button className="ghost sm" onClick={() => setImageFor(current)}>
              Edit folder image
            </button>
          )}
          <span className="spacer" />
          <button className="pri sm" onClick={add}>
            + Add to this folder
          </button>
        </div>
        {shown.length ? grid(shown) : <EmptyState>No patterns in this folder match.</EmptyState>}
      </>
    );
  } else if (mode === 'all' || q) {
    const shown = patterns.filter(match).sort(comparePatterns);
    body = (
      <>
        {q && mode === 'folders' && <p className="meta hint">Matches across all designers</p>}
        {shown.length ? grid(shown) : <EmptyState>No patterns match that search.</EmptyState>}
      </>
    );
  } else {
    const list = [...folders.entries()]
      .map(([k, f]) => ({ k, f, shown: f.list.filter(match).length }))
      .filter((x) => !status || x.shown)
      // "No designer" goes last.
      .sort((a, b) => Number(a.k === '') - Number(b.k === '') || a.f.name.localeCompare(b.f.name));
    body = !list.length ? (
      <EmptyState>No patterns with that status.</EmptyState>
    ) : (
      <PatternGrid>
        {list.map(({ k, f, shown }) => (
          <FolderCard
            key={k}
            folder={f}
            shown={status ? shown : undefined}
            meta={folderMeta(k)}
            canEditImage={canEditImages}
            onOpen={() => {
              setFolderKey(k);
              setQuery('');
              scrollTo({ top: 0 });
            }}
            onEditImage={() => setImageFor(k)}
          />
        ))}
      </PatternGrid>
    );
  }

  return (
    <>
      <div className="bar">
        <SearchBox label="Search patterns" placeholder="Search patterns, designers, threads" value={query} onChange={setQuery} />
        <StatusSelect allOption className="auto" aria-label="Filter by status" value={status} onChange={setStatus} />
        <SegmentedControl
          label="Pattern view"
          value={mode}
          onChange={changeMode}
          options={[
            { value: 'folders', label: 'Folders' },
            { value: 'all', label: 'All patterns' },
          ]}
        />
        <button className="pri" onClick={add}>
          + Add pattern
        </button>
      </div>
      {body}
      {renaming && current != null && (
        <RenameFolderDialog folderKey={current} onClose={() => setRenaming(false)} onRenamed={setFolderKey} />
      )}
      {imageFor != null && <FolderImageDialog folderKey={imageFor} onClose={() => setImageFor(null)} />}
    </>
  );
}
