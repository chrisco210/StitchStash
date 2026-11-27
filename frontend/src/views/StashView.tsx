import { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { Group } from '../components/Group';
import { ListRow } from '../components/ListRow';
import { SearchBox } from '../components/SearchBox';
import { BulkDialog } from '../dialogs/BulkDialog';
import { ThreadDialog } from '../dialogs/ThreadDialog';
import type { Thread } from '../lib/types';
import { useLibrary } from '../state/LibraryContext';

/** The thread stash, grouped by brand, with quick +/- quantity buttons. */
export function StashView() {
  const { threads, library } = useLibrary();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ id?: string } | null>(null);
  const [bulk, setBulk] = useState(false);

  const q = query.trim().toLowerCase();
  const shown = threads
    .filter((t) => !q || [t.brand, t.code, t.name].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.brand.localeCompare(b.brand) || String(a.code).localeCompare(String(b.code), undefined, { numeric: true }));
  const groups = new Map<string, Thread[]>();
  for (const t of shown) groups.set(t.brand, [...(groups.get(t.brand) || []), t]);
  const bump = (t: Thread, by: number) => library.saveSoon(t.id, { ...t, qty: Math.max(0, (+t.qty || 0) + by) });
  const add = () => setEditing({});

  return (
    <>
      <div className="bar">
        <SearchBox label="Search stash" placeholder="Search by brand, number or color" value={query} onChange={setQuery} />
        <button className="ghost" onClick={() => setBulk(true)}>
          Paste a list
        </button>
        <button className="pri" onClick={add}>
          + Add thread
        </button>
      </div>
      {!threads.length ? (
        <EmptyState
          title="No threads in your stash yet"
          action={
            <button className="pri" onClick={add}>
              + Add thread
            </button>
          }
        >
          Add them one at a time, or paste a whole list at once.
        </EmptyState>
      ) : !shown.length ? (
        <EmptyState>No threads match that search.</EmptyState>
      ) : (
        [...groups].map(([brand, list]) => (
          <Group key={brand} title={brand}>
            <div className="rows">
              {list.map((t) => (
                <ListRow
                  key={t.id}
                  color={t.color}
                  actions={
                    <>
                      <button className="sm" aria-label={`One fewer ${t.brand} ${t.code}`} onClick={() => bump(t, -1)}>
                        −
                      </button>
                      <output>{+t.qty || 0}</output>
                      <button className="sm" aria-label={`One more ${t.brand} ${t.code}`} onClick={() => bump(t, 1)}>
                        +
                      </button>
                    </>
                  }
                >
                  <button className="ghost rowlink" onClick={() => setEditing({ id: t.id })}>
                    <b>{t.code}</b> <span className="meta">{t.name || ''}</span>
                  </button>
                </ListRow>
              ))}
            </div>
          </Group>
        ))
      )}
      {editing && <ThreadDialog threadId={editing.id} onClose={() => setEditing(null)} />}
      {bulk && <BulkDialog onClose={() => setBulk(false)} />}
    </>
  );
}
