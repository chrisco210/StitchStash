import { useState, type ReactNode } from 'react';
import { EmptyState } from '../components/EmptyState';
import { Group } from '../components/Group';
import { MissingList } from '../components/MissingList';
import { PatternGrid, PatternTile, TileActions } from '../components/PatternCard';
import { SearchBox } from '../components/SearchBox';
import { isWip, missingThreads } from '../lib/domain';
import type { Pattern } from '../lib/types';
import { useLibrary } from '../state/LibraryContext';
import type { OpenPattern } from './types';
import { useSetStatus } from './useSetStatus';

/** Works in progress: patterns being stitched, and ones waiting to be finished. */
export function WipView({ onOpenPattern }: { onOpenPattern: OpenPattern }) {
  const { patterns, stash } = useLibrary();
  const setStatus = useSetStatus();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = patterns.filter(isWip);
  const shown = all
    .filter((p) => !q || [p.name, p.designer, p.notes].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const stitching = shown.filter((p) => p.status === 'In progress');
  const finishing = shown.filter((p) => p.status === 'Needs finishing');

  const section = (title: string, sub: string, list: Pattern[], tile: (p: Pattern) => ReactNode, emptyMsg: string) => (
    <Group title={title} count={list.length} sub={sub}>
      {list.length ? <PatternGrid>{list.map(tile)}</PatternGrid> : <EmptyState compact>{q ? 'No matches.' : emptyMsg}</EmptyState>}
    </Group>
  );

  let body;
  if (!all.length) {
    body = (
      <EmptyState
        title="Nothing on the needle"
        action={
          <a className="btn pri" href="#ready">
            See what’s ready
          </a>
        }
      >
        Patterns marked “Stitching” or “Stitched – needs finishing” show up here. Start one from the Ready to stitch tab, or change a
        pattern’s status.
      </EmptyState>
    );
  } else if (!shown.length) {
    body = <EmptyState>No works in progress match that search.</EmptyState>;
  } else {
    body = (
      <>
        {section(
          'On the needle',
          'Currently stitching.',
          stitching,
          (p) => (
            <PatternTile key={p.id} pattern={p} stash={stash} onOpen={onOpenPattern}>
              <MissingList missing={missingThreads(p, stash)} />
              <TileActions>
                <button className="sm pri" onClick={() => setStatus(p, 'Needs finishing')}>
                  Done stitching
                </button>
              </TileActions>
            </PatternTile>
          ),
          'Nothing on the needle right now.',
        )}
        {section(
          'Stitched – needs finishing',
          'Stitching is done; waiting to be made into an ornament, pillow, etc. or sent to a finisher.',
          finishing,
          (p) => (
            <PatternTile key={p.id} pattern={p} stash={stash} onOpen={onOpenPattern}>
              {p.notes && (
                <div className="miss notes">
                  <b>Notes:</b>
                  <div>{p.notes.length > 140 ? p.notes.slice(0, 140) + '…' : p.notes}</div>
                </div>
              )}
              <TileActions>
                <button className="sm pri" onClick={() => setStatus(p, 'Finished')}>
                  Mark finished
                </button>
                <button className="sm ghost" onClick={() => setStatus(p, 'In progress')}>
                  Back to stitching
                </button>
              </TileActions>
            </PatternTile>
          ),
          'Nothing waiting for finishing.',
        )}
      </>
    );
  }

  return (
    <>
      <div className="bar">
        <SearchBox label="Search projects in progress" placeholder="Search projects in progress" value={query} onChange={setQuery} />
      </div>
      {body}
    </>
  );
}
